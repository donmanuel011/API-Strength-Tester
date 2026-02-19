#!/usr/bin/env node

import { Command } from "commander";
import axios from "axios";
import pLimit from "p-limit";
import fs from "fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function nowMs() {
  const [s, ns] = process.hrtime();
  return s * 1000 + ns / 1e6;
}

function parseHeaders(list) {
  const headers = {};
  for (const item of list || []) {
    const idx = item.indexOf(":");
    if (idx === -1) continue;
    const k = item.slice(0, idx).trim();
    const v = item.slice(idx + 1).trim();
    if (k) headers[k] = v;
  }
  return headers;
}

function percentile(arr, p) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * s.length) - 1;
  return s[Math.max(0, Math.min(idx, s.length - 1))];
}

async function makeRequest({ url, method, headers, data, timeoutMs }) {
  const start = nowMs();
  try {
    const res = await axios({
      url,
      method,
      headers,
      data,
      timeout: timeoutMs,
      proxy: false, // IMPORTANT on Windows/corporate networks
      validateStatus: () => true // do not throw for 4xx/5xx
    });

    const end = nowMs();
    const ok = res.status >= 200 && res.status < 400;

    return {
      success: ok,
      status: res.status,
      time: end - start
    };
  } catch (error) {
    const end = nowMs();
    return {
      success: false,
      status: "ERR",
      time: end - start,
      error: error?.message || "Request failed"
    };
  }
}

/* -------------------- Commander Section -------------------- */
const program = new Command();

program
  .name("api-test")
  .description("API Stress Tester CLI - send N requests and report latency stats")
  .requiredOption("-u, --url <url>", "Target URL")
  .option("-m, --method <method>", "HTTP method (GET/POST/PUT/DELETE/PATCH)", "GET")
  .option("-n, --requests <number>", "Number of requests", "20")
  .option("-c, --concurrency <number>", "Concurrent requests", "5")
  .option("-t, --timeout <ms>", "Request timeout in ms", "10000")
  .option("--delay <ms>", "Delay between requests (ms)", "0")
  .option(
    "-H, --header <k:v>",
    "Custom headers (repeatable). Example: -H 'Authorization: Bearer X'",
    (value, previous) => {
      previous.push(value);
      return previous;
    },
    []
  )
  .option("-d, --data <json>", "JSON body for POST/PUT/PATCH")
  .option("--json <path>", "Save full results to JSON file")
  .option("--silent", "Hide progress output", false);

program.parse(process.argv);

const options = program.opts();
/* ----------------------------------------------------------- */

const url = options.url;
const method = String(options.method).toUpperCase();
const totalRequests = Math.max(1, parseInt(options.requests, 10));
const concurrency = Math.max(1, parseInt(options.concurrency, 10));
const timeoutMs = Math.max(100, parseInt(options.timeout, 10));
const delayMs = Math.max(0, parseInt(options.delay, 10));
const headers = parseHeaders(options.header);

let data = undefined;
if (options.data) {
  try {
    data = JSON.parse(options.data);
    if (!headers["Content-Type"] && !headers["content-type"]) {
      headers["Content-Type"] = "application/json";
    }
  } catch {
    console.error("❌ Invalid JSON passed to --data");
    process.exit(1);
  }
}

async function runTest() {
  console.log("\n🚀 API Stress Tester");
  console.log(`URL: ${url}`);
  console.log(`Method: ${method}`);
  console.log(`Total Requests: ${totalRequests}`);
  console.log(`Concurrency: ${concurrency}`);
  console.log(`Timeout: ${timeoutMs} ms`);
  console.log(`Delay: ${delayMs} ms\n`);

  const limit = pLimit(concurrency);
  const results = [];
  let done = 0;

  const tasks = Array.from({ length: totalRequests }, (_, i) =>
    limit(async () => {
      if (delayMs) await sleep(delayMs);

      const r = await makeRequest({ url, method, headers, data, timeoutMs });
      results[i] = r;
      done++;

      if (!options.silent) {
        const step = Math.max(1, Math.floor(totalRequests / 20));
        if (done % step === 0 || done === totalRequests) {
          process.stdout.write(`Progress: ${done}/${totalRequests}\r`);
        }
      }
    })
  );

  const startAll = Date.now();
  await Promise.all(tasks);
  const duration = Date.now() - startAll;

  if (!options.silent) process.stdout.write("\n");

  const successCount = results.filter((r) => r.success).length;
  const failCount = totalRequests - successCount;

  const times = results.map((r) => r.time);
  const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const p50 = percentile(times, 50);
  const p95 = percentile(times, 95);
  const p99 = percentile(times, 99);

  const codes = {};
  for (const r of results) {
    const key = r.status ?? "ERR";
    codes[key] = (codes[key] || 0) + 1;
  }

  console.log("📊 Results:");
  console.log(`Duration: ${duration} ms`);
  console.log(`Success: ${successCount}`);
  console.log(`Failed: ${failCount}`);
  console.log(`Success Rate: ${((successCount / totalRequests) * 100).toFixed(2)}%`);
  console.log(`Average Time: ${avgTime.toFixed(2)} ms`);
  console.log(`p50 Time: ${p50.toFixed(2)} ms`);
  console.log(`p95 Time: ${p95.toFixed(2)} ms`);
  console.log(`p99 Time: ${p99.toFixed(2)} ms`);
  console.log(`Min Time: ${minTime.toFixed(2)} ms`);
  console.log(`Max Time: ${maxTime.toFixed(2)} ms`);

  console.log("\nStatus Breakdown:");
  Object.entries(codes)
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    .forEach(([code, count]) => console.log(`${code}: ${count}`));

  const firstErr = results.find((r) => r.status === "ERR");
  if (firstErr) {
    console.log("\nFirst ERR sample:", firstErr.error);
  }

  if (options.json) {
    const out = {
      meta: {
        url,
        method,
        totalRequests,
        concurrency,
        timeoutMs,
        delayMs,
        durationMs: duration,
        timestamp: new Date().toISOString()
      },
      summary: {
        successCount,
        failCount,
        successRate: (successCount / totalRequests) * 100,
        avgMs: avgTime,
        minMs: minTime,
        maxMs: maxTime,
        p50Ms: p50,
        p95Ms: p95,
        p99Ms: p99,
        statusCodes: codes
      },
      results
    };

    fs.writeFileSync(options.json, JSON.stringify(out, null, 2));
    console.log(`\n✅ Saved JSON report to: ${options.json}`);
  }

  // Exit code useful for CI
  process.exit(failCount > 0 ? 2 : 0);
}

runTest();
