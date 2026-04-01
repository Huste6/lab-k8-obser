# Grafana Dashboards

## Cách Import Dashboards

### Bước 1: Truy cập Grafana
```bash
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80
```

Mở browser: http://localhost:3000
- Username: `admin`
- Password: (lấy bằng lệnh: `kubectl get secret -n monitoring prometheus-grafana -o jsonpath="{.data.admin-password}" | base64 --decode`)

### Bước 2: Import Dashboard

1. Trong Grafana UI, click icon **"+"** ở sidebar bên trái
2. Chọn **"Import"**
3. Click **"Upload JSON file"**
4. Chọn file dashboard từ thư mục này
5. Chọn **Prometheus** datasource cho các panels
6. Click **"Import"**

## Dashboards Có Sẵn

### 1. Application Overview (`01-application-overview.json`)
**Mô tả**: Tổng quan về performance của application

**Metrics hiển thị:**
- Total Requests per Second (RPS)
- Average Response Time (P95, P99 latency)
- Error Rate (%)
- Active Connections
- Requests by Status Code
- Database Query Duration
- Pod CPU Usage
- Pod Memory Usage

**Queries mẫu:**
```promql
# Request rate
sum(rate(http_requests_total{namespace="app"}[5m]))

# P95 latency
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))

# Error rate
sum(rate(http_requests_total{status_code=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) * 100
```

---

### 2. Backend Performance (Có thể tự tạo)
**Mô tả**: Chi tiết về backend service

**Metrics gợi ý:**
- Requests by Endpoint
- Response Time by Endpoint
- Database Connections
- Node.js Memory Heap
- Event Loop Lag
- GC Pause Time

**Queries gợi ý:**
```promql
# Requests by route
sum(rate(http_requests_total{app="backend"}[5m])) by (route)

# Memory usage
process_resident_memory_bytes{app="backend"}

# Database operations
rate(db_query_duration_seconds_count[5m])
```

---

### 3. Logs Explorer (Sử dụng Loki)

**Tạo Log Panel:**

1. Tạo dashboard mới
2. Add panel
3. Chọn **Loki** datasource
4. Query mẫu:

```logql
# All logs from app namespace
{namespace="app"}

# Error logs only
{namespace="app"} |= "error"

# Backend logs with level=error
{namespace="app", app="backend"} | json | level="error"

# Count errors per minute
sum(count_over_time({namespace="app", level="error"}[1m]))

# Top 10 error messages
topk(10, sum by (msg) (count_over_time({namespace="app"} |= "error" [5m])))
```

---

## LogQL Query Examples

### Basic Queries
```logql
# All logs from specific pod
{pod="backend-xxx"}

# Logs containing specific text
{namespace="app"} |= "database"

# Logs NOT containing text
{namespace="app"} != "health"

# Multiple filters
{namespace="app", app="backend"} |= "error" != "test"
```

### JSON Parsing
```logql
# Parse JSON logs
{app="backend"} | json

# Filter by JSON field
{app="backend"} | json | level="error"

# Multiple JSON fields
{app="backend"} | json | level="error" | status_code="500"
```

### Aggregations
```logql
# Count logs
count_over_time({namespace="app"}[5m])

# Rate of logs
rate({namespace="app"}[5m])

# Sum by label
sum by (pod) (count_over_time({namespace="app"}[5m]))
```

### Pattern Matching
```logql
# Regex filter
{namespace="app"} |~ "error|Error|ERROR"

# Extract value
{app="backend"} | regexp "duration=(?P<duration>\\d+)"
```

---

## PromQL Query Examples

### HTTP Metrics
```promql
# Total request rate
sum(rate(http_requests_total[5m]))

# Request rate by status
sum(rate(http_requests_total[5m])) by (status_code)

# Success rate
sum(rate(http_requests_total{status_code!~"5.."}[5m])) 
/ 
sum(rate(http_requests_total[5m]))
```

### Latency Metrics
```promql
# Average latency
rate(http_request_duration_seconds_sum[5m]) 
/ 
rate(http_request_duration_seconds_count[5m])

# P50 latency
histogram_quantile(0.50, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))

# P95 latency
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))

# P99 latency
histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))
```

### Resource Metrics
```promql
# CPU usage
sum(rate(container_cpu_usage_seconds_total{namespace="app"}[5m])) by (pod)

# Memory usage
sum(container_memory_usage_bytes{namespace="app"}) by (pod)

# Network I/O
rate(container_network_receive_bytes_total{namespace="app"}[5m])
rate(container_network_transmit_bytes_total{namespace="app"}[5m])
```

---

## Tips cho Presentation

### 1. Chuẩn bị trước
- Import tất cả dashboards trước khi present
- Test các queries để đảm bảo có data
- Chạy traffic generator để có data real-time

### 2. Demo Flow
1. **Show Application Overview Dashboard**
   - Giải thích mỗi panel đang monitor metric gì
   - Generate traffic và show metrics thay đổi real-time

2. **Show Logs trong Grafana Explore**
   - Query logs từ Loki
   - Filter logs theo level, pod, time range
   - Show JSON log parsing

3. **Trigger Error và Observe**
   - Gọi endpoint /api/error-test
   - Show error spike trong metrics
   - Show error logs xuất hiện

4. **Show Correlation**
   - Khi có error trong logs
   - Show tương ứng error rate tăng trong metrics
   - Demonstrate cách trace vấn đề

### 3. Câu hỏi hay gặp trong present

**Q: Tại sao dùng Prometheus + Loki thay vì chỉ dùng một?**
A: 
- Prometheus: Tốt cho time-series metrics (numbers), có query language mạnh (PromQL)
- Loki: Tốt cho logs (text), lightweight, không index full-text
- Kết hợp cả 2: Metrics cho overview, logs cho debugging chi tiết

**Q: Scrape interval 15s có phù hợp không?**
A: 
- 15s: Good for production, balanced giữa accuracy và resource
- 5s: Nếu cần real-time hơn
- 30s-1m: Nếu muốn tiết kiệm resource

**Q: Retention policy?**
A: 
- Demo: 7 days (đủ để test)
- Production: 15-30 days cho Prometheus, 30-90 days cho Loki
- Long-term: Dùng Thanos hoặc Cortex cho Prometheus

---

## Troubleshooting Dashboards

### Dashboard không có data
```bash
# Check Prometheus targets
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# Vào http://localhost:9090/targets

# Check ServiceMonitors
kubectl get servicemonitor -n app

# Check metrics endpoint
kubectl port-forward -n app svc/backend 8080:8080
curl http://localhost:8080/metrics
```

### Loki không có logs
```bash
# Check Promtail pods
kubectl get pods -n monitoring | grep promtail
kubectl logs -n monitoring -l app=promtail

# Check Loki status
kubectl logs -n monitoring -l app=loki
```

### Queries chạy chậm
- Giảm time range
- Tăng step/interval
- Optimize queries (dùng recording rules)