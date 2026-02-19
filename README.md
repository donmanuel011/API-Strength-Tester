API Stress Tester CLI



A lightweight Node.js command-line tool to load test REST APIs with configurable concurrency, latency percentiles (p50/p95/p99), rate-limit aware delay control, and JSON report export.



Designed for backend performance testing, DevOps benchmarking, and API reliability analysis.



Features



Send N requests with configurable concurrency



Supports GET, POST, PUT, PATCH, DELETE



Custom headers and JSON body support



Latency metrics:



Average



Min / Max



p50



p95



p99



Status code breakdown (detect 429, 5xx, etc.)



--delay option for rate-limit friendly testing



JSON report export (--json)



Proxy-safe configuration (Windows compatible)



Tech Stack



Node.js



Axios



Commander.js



p-limit



Native high-resolution timing (process.hrtime)



Installation



Clone the repository:



git clone https://github.com/YOUR\_USERNAME/api-stress-tester.git

cd api-stress-tester





Install dependencies:



npm install





(Optional) Link globally:



npm link





You can now run:



api-test --help



Usage

Basic GET Test

api-test -u https://jsonplaceholder.typicode.com/posts -n 20 -c 5



Rate-Limit Friendly Test

api-test -u "https://api.coingecko.com/api/v3/ping" -n 5 -c 1 --delay 2000



POST Request with JSON Body (Windows CMD)

api-test -u http://localhost:3000/login -m POST -n 50 -c 10 -H "Content-Type: application/json" -d "{\\"email\\":\\"test@test.com\\",\\"password\\":\\"123\\"}"



Custom Authorization Header

api-test -u https://api.github.com/repos/nodejs/node -n 20 -c 5 -H "Authorization: Bearer YOUR\_TOKEN"



Export Results to JSON

api-test -u https://jsonplaceholder.typicode.com/posts -n 20 -c 5 --json report.json



Sample Output

API Stress Tester

URL: https://api.coingecko.com/api/v3/ping

Method: GET

Total Requests: 5

Concurrency: 1

Timeout: 10000 ms

Delay: 2000 ms



Results:

Duration: 12921 ms

Success: 5

Failed: 0

Success Rate: 100.00%

Average Time: 582.94 ms

p50 Time: 557.98 ms

p95 Time: 864.51 ms

p99 Time: 864.51 ms

Min Time: 419.20 ms

Max Time: 864.51 ms



Status Breakdown:

200: 5



CLI Options

Option	Description

-u, --url	Target API URL (required)

-m, --method	HTTP method (default: GET)

-n, --requests	Total number of requests

-c, --concurrency	Number of concurrent requests

-t, --timeout	Request timeout in milliseconds

--delay	Delay between requests in milliseconds

-H, --header	Custom headers (repeatable)

-d, --data	JSON body (for POST/PUT/PATCH)

--json	Export results to JSON file

--silent	Hide progress output

Performance Metrics Explained



p50 (Median) – Typical response time



p95 – 95% of requests are faster than this value



p99 – Near worst-case latency



429 – Rate limiting detected



5xx – Server instability



ERR – Network-level failure



Notes



Public APIs often enforce rate limits.



Use --delay when testing third-party APIs.



Only stress-test APIs you own or have permission to test.

