# 📦 K8s Monitoring Demo - Project Overview

## 🎯 Mục đích
Project demo hoàn chỉnh về Kubernetes Observability với:
- **Prometheus**: Thu thập và query metrics
- **Loki**: Thu thập và query logs  
- **Grafana**: Visualization platform
- **Demo Application**: Full-stack app (React + Express + MongoDB)

## 📁 Cấu trúc Project

```
k8s-monitoring-demo/
├── README.md                    # Hướng dẫn chi tiết đầy đủ
├── QUICKSTART.md               # Hướng dẫn nhanh 15 phút
├── ARCHITECTURE.md             # Kiến trúc và flow diagrams
│
├── setup/                      # Kubernetes setup files
│   ├── namespaces.yaml     # Tạo 2 namespaces: monitoring + app
│   ├── prometheus-values.yaml  # Helm values cho Prometheus Stack
│   ├── loki-values.yaml       # Helm values cho Loki Stack
│   └── grafana-datasource-loki.yaml  # Config Loki trong Grafana
│
├── app/                        # Kubernetes manifests cho demo app
│   ├── mongodb/
│   │   ├── deployment.yaml    # MongoDB + MongoDB Exporter
│   │   └── servicemonitor.yaml # Prometheus ServiceMonitor
│   ├── backend/
│   │   ├── deployment.yaml    # Express.js API với metrics
│   │   └── servicemonitor.yaml
│   └── frontend/
│       └── deployment.yaml    # React app với Nginx
│
├── src/                        # Source code
│   ├── backend/
│   │   ├── server.js          # Express API với prom-client & winston
│   │   ├── package.json
│   │   ├── Dockerfile
│   │   └── .env.example
│   └── frontend/
│       ├── src/
│       │   ├── App.js         # React UI
│       │   ├── App.css
│       │   └── index.js
│       ├── public/
│       │   └── index.html
│       ├── package.json
│       ├── Dockerfile
│       └── nginx.conf         # Nginx config với JSON logging
│
├── dashboards/                 # Grafana dashboards
│   ├── README.md              # Hướng dẫn import và queries
│   └── application-overview.json  # Dashboard mẫu
│
└── scripts/                    # Helper scripts
    ├── setup-reference.sh     # Reference các lệnh setup
    ├── build-and-push.sh      # Build Docker images
    └── generate-traffic.sh    # Generate traffic cho demo
```

## 🔑 Key Features

### 1. Monitoring Stack
- ✅ Prometheus với custom metrics từ app
- ✅ Loki với structured logging (JSON)
- ✅ Grafana với Prometheus + Loki datasources
- ✅ Promtail auto-collect logs từ tất cả pods
- ✅ ServiceMonitors tự động discover targets

### 2. Demo Application
- ✅ Frontend: React SPA với Material-like UI
- ✅ Backend: Express REST API với metrics endpoint
- ✅ Database: MongoDB với MongoDB Exporter
- ✅ Full CRUD operations
- ✅ Health checks
- ✅ Error testing endpoint

### 3. Metrics Collected
**Backend:**
- HTTP request duration (histogram)
- HTTP request total (counter)
- Active connections (gauge)
- Database query duration (histogram)
- Node.js default metrics (CPU, memory, GC)

**MongoDB:**
- Connections current
- Operations per second
- Memory usage
- Collection stats

**System:**
- Pod CPU/Memory usage
- Network I/O
- Container metrics

### 4. Logs Structure
```json
{
  "timestamp": "2024-01-01T12:00:00.000Z",
  "level": "info",
  "method": "GET",
  "path": "/api/items",
  "status": 200,
  "duration": 0.045,
  "ip": "10.0.0.1"
}
```

## 🚀 Quick Start

### Minimal Setup (5 lệnh)
```bash
# 1. Create namespaces
kubectl apply -f setup/namespaces.yaml

# 2. Add repos
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo add grafana https://grafana.github.io/helm-charts
helm repo update

# 3. Install Prometheus + Grafana
helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring --values setup/prometheus-values.yaml --wait

# 4. Install Loki
helm install loki grafana/loki-stack \
  --namespace monitoring --values setup/loki-values.yaml --wait

# 5. Deploy app
kubectl apply -f app/mongodb/
kubectl apply -f app/backend/
kubectl apply -f app/frontend/
```

### Access
```bash
# Grafana
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80
# http://localhost:3000 (admin / admin123)

# App
kubectl port-forward -n app svc/frontend 8081:80
# http://localhost:8081
```

## 📊 Grafana Queries Mẫu

### PromQL (Prometheus)
```promql
# Request rate
sum(rate(http_requests_total{namespace="app"}[5m]))

# P95 latency
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))

# Error rate %
sum(rate(http_requests_total{status_code=~"5.."}[5m])) 
/ sum(rate(http_requests_total[5m])) * 100
```

### LogQL (Loki)
```logql
# All app logs
{namespace="app"}

# Error logs
{namespace="app"} |= "error"

# Backend errors
{namespace="app", app="backend"} | json | level="error"

# Count errors per minute
sum(count_over_time({namespace="app", level="error"}[1m]))
```

## 🎓 Presentation Flow

### 1. Introduction (2 phút)
- Giới thiệu vấn đề: Tại sao cần monitoring?
- 3 trụ cột observability: Metrics, Logs, Traces
- Project này cover Metrics + Logs (Traces chỉ lý thuyết)

### 2. Architecture (3 phút)
- Show diagram trong ARCHITECTURE.md
- Giải thích flow:
  - Prometheus scrape metrics từ /metrics endpoints
  - Promtail ship logs đến Loki
  - Grafana query cả 2 sources
- 2 namespaces riêng biệt: monitoring vs app

### 3. Demo Setup (5 phút)
- Show các file YAML
- Giải thích:
  - Helm values customization
  - ServiceMonitor CRD
  - Resources limits
  - Logging configuration

### 4. Live Demo (10 phút)
**Step 1:** Show application
- Open frontend UI
- Thực hiện CRUD operations
- Show backend logs real-time

**Step 2:** Show metrics in Grafana
- Open dashboard
- Explain các panels
- Generate traffic → show metrics change

**Step 3:** Show logs in Grafana
- Open Explore
- Query logs với filters
- Parse JSON logs

**Step 4:** Error handling
- Click "Test Error" button
- Show error spike in metrics
- Show error logs
- Demonstrate correlation

### 5. Advanced Concepts (3 phút)
- Recording rules
- Alerting rules
- Long-term storage (Thanos, Cortex)
- Log retention policies

### 6. Trace (Lý thuyết) (2 phút)
- Distributed tracing concepts
- Span, Trace, Trace ID
- Tools: Jaeger, Zipkin, OpenTelemetry
- Khi nào cần traces?

### 7. Q&A (5 phút)

## ❓ Common Questions & Answers

**Q: Tại sao không dùng ELK Stack?**
A: Loki lighter, không index full-text → tiết kiệm storage. ELK tốt cho full-text search phức tạp.

**Q: ServiceMonitor là gì?**
A: Custom Resource của Prometheus Operator, tự động config scrape targets dựa trên labels.

**Q: Có thể dùng cho production không?**
A: Có, nhưng cần:
- Tăng resources (CPU/memory)
- Setup persistent storage đúng cách
- Configure retention policies
- Add alerting rules
- Consider HA setup

**Q: Làm sao scale Prometheus?**
A: Dùng Prometheus Federation hoặc Thanos cho long-term storage và global view.

**Q: Log format JSON có cần thiết không?**
A: Không bắt buộc nhưng HIGHLY recommended. Dễ parse, filter, và aggregate hơn nhiều.

## 🛠️ Customization

### Thay đổi scrape interval
Edit `setup/prometheus-values.yaml`:
```yaml
prometheus:
  prometheusSpec:
    scrapeInterval: 30s  # Tăng từ 15s → 30s
```

### Thay đổi retention
```yaml
prometheus:
  prometheusSpec:
    retention: 15d  # Tăng từ 7d → 15d
```

### Add alert rules
Create file `setup/alert-rules.yaml`:
```yaml
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: app-alerts
  namespace: monitoring
spec:
  groups:
  - name: app
    rules:
    - alert: HighErrorRate
      expr: rate(http_requests_total{status_code=~"5.."}[5m]) > 0.05
      for: 5m
      annotations:
        summary: "High error rate detected"
```

## 📈 Metrics Best Practices

1. **Counter**: Cho values chỉ tăng (requests, errors)
2. **Gauge**: Cho values có thể tăng/giảm (connections, memory)
3. **Histogram**: Cho distributions (latency, request size)
4. **Summary**: Tương tự histogram nhưng calculate phía client

## 📝 Logging Best Practices

1. **Structured logging**: Dùng JSON
2. **Log levels**: ERROR, WARN, INFO, DEBUG
3. **Consistent fields**: timestamp, level, message, context
4. **Avoid sensitive data**: Không log passwords, tokens
5. **Sample high-volume logs**: Rate limit nếu quá nhiều

## 🎯 Next Steps

Sau khi demo, có thể extend:
- [ ] Add alerting rules
- [ ] Integrate với Slack/email notifications
- [ ] Add more dashboards
- [ ] Implement distributed tracing với Jaeger
- [ ] Add APM (Application Performance Monitoring)
- [ ] Setup Prometheus remote write
- [ ] Configure Grafana RBAC
- [ ] Add custom recording rules

## 📚 Tài liệu tham khảo

- [Prometheus Documentation](https://prometheus.io/docs/)
- [Loki Documentation](https://grafana.com/docs/loki/)
- [Grafana Documentation](https://grafana.com/docs/grafana/)
- [PromQL Cheat Sheet](https://promlabs.com/promql-cheat-sheet/)
- [LogQL Cheat Sheet](https://grafana.com/docs/loki/latest/logql/)

---

**Prepared by:** K8s Monitoring Demo Team  
**Last Updated:** 2024  
**Version:** 1.0.0

Chúc bạn present thành công! 🎉🚀