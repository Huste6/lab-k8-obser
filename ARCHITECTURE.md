# K8s Monitoring Demo - Architecture

## 1. Sơ đồ tổng quan Architecture

```mermaid
graph TB
    subgraph "Namespace: monitoring"
        Prometheus[Prometheus<br/>Thu thập metrics]
        Loki[Loki<br/>Thu thập logs]
        Grafana[Grafana<br/>Dashboard visualization]
        Promtail[Promtail<br/>Log shipper]
    end
    
    subgraph "Namespace: app"
        FE[Frontend<br/>ReactJS]
        BE[Backend<br/>Express.js]
        DB[(MongoDB)]
    end
    
    FE -->|HTTP requests| BE
    BE -->|Query/Write| DB
    
    Promtail -.->|Ship logs| Loki
    Prometheus -->|Scrape metrics| FE
    Prometheus -->|Scrape metrics| BE
    Prometheus -->|Scrape metrics| DB
    
    FE -.->|stdout logs| Promtail
    BE -.->|stdout logs| Promtail
    DB -.->|stdout logs| Promtail
    
    Grafana -->|Query metrics| Prometheus
    Grafana -->|Query logs| Loki
    
    User[User] -->|Access dashboard| Grafana
    User -->|Access app| FE

    style Prometheus fill:#ff6b6b
    style Loki fill:#4ecdc4
    style Grafana fill:#ffe66d
    style Promtail fill:#95e1d3
```

## 2. Flow Data chi tiết

### 2.1 Metrics Flow (Prometheus)
```mermaid
sequenceDiagram
    participant App as Application Pods
    participant Prom as Prometheus
    participant Graf as Grafana
    
    loop Every 15s (scrape_interval)
        Prom->>App: GET /metrics
        App-->>Prom: Metrics (Prometheus format)
    end
    
    Graf->>Prom: PromQL Query
    Prom-->>Graf: Time-series data
    Graf->>Graf: Render dashboard
```

### 2.2 Logs Flow (Loki + Promtail)
```mermaid
sequenceDiagram
    participant App as Application Pods
    participant K8s as Kubernetes API
    participant Promtail as Promtail
    participant Loki as Loki
    participant Graf as Grafana
    
    App->>K8s: Write logs to stdout/stderr
    Promtail->>K8s: Watch pod logs
    K8s-->>Promtail: Stream logs
    Promtail->>Promtail: Add labels (namespace, pod, container)
    Promtail->>Loki: Push logs
    
    Graf->>Loki: LogQL Query
    Loki-->>Graf: Filtered logs
    Graf->>Graf: Display logs
```

## 3. Application Architecture

### 3.1 Component Diagram
```mermaid
graph LR
    subgraph "Frontend Pod"
        React[React App<br/>Port 3000]
        NginxFE[Nginx]
        React --> NginxFE
    end
    
    subgraph "Backend Pod"
        Express[Express.js<br/>Port 8080]
        PromClient[prom-client]
        Express --> PromClient
    end
    
    subgraph "Database Pod"
        Mongo[(MongoDB<br/>Port 27017)]
        MongoExp[MongoDB Exporter<br/>Port 9216]
        Mongo --> MongoExp
    end
    
    NginxFE -->|API calls| Express
    Express -->|CRUD| Mongo
    
    PromClient -.->|Expose /metrics| Prometheus
    MongoExp -.->|Expose /metrics| Prometheus
```

## 4. Monitoring Metrics

### Frontend Metrics
- HTTP request duration
- HTTP request count
- Error rate
- Response time

### Backend Metrics
- HTTP requests total
- Request duration
- Error count by endpoint
- Active connections
- Database query duration

### Database Metrics (MongoDB Exporter)
- Connections current
- Operations per second
- Memory usage
- Disk usage

## 5. Logging Strategy

### Log Labels (Promtail)
```yaml
- namespace
- pod_name
- container_name
- app_name
- environment
```

### Log Levels
- ERROR: Lỗi nghiêm trọng
- WARN: Cảnh báo
- INFO: Thông tin chung
- DEBUG: Chi tiết debug

## 6. Demo Scenario Flow

```mermaid
sequenceDiagram
    participant User
    participant FE as Frontend
    participant BE as Backend
    participant DB as MongoDB
    participant Graf as Grafana
    
    User->>FE: Access website
    FE->>BE: GET /api/items
    BE->>DB: find()
    DB-->>BE: Return data
    BE-->>FE: JSON response
    FE-->>User: Display items
    
    Note over FE,DB: Logs được ghi vào stdout
    Note over FE,DB: Metrics được expose tại /metrics
    
    User->>Graf: Open dashboard
    Graf->>Graf: Show metrics & logs
    Note over Graf: - Request count<br/>- Response time<br/>- Error logs<br/>- Database queries
```

## 7. Grafana Dashboards

### Dashboard 1: Application Overview
- Total requests/sec
- Average response time
- Error rate %
- Active users

### Dashboard 2: Backend Performance
- Requests by endpoint
- P95/P99 latency
- Error logs timeline
- Database query performance

### Dashboard 3: Infrastructure
- Pod CPU/Memory usage
- Network I/O
- Database connections
- Storage usage

## 8. Trace (Lý thuyết)

### Distributed Tracing Concepts
- **Span**: Một đơn vị công việc (một API call, một database query)
- **Trace**: Tập hợp các spans tạo thành một request hoàn chỉnh
- **Trace ID**: ID duy nhất cho mỗi request xuyên suốt các services

### Trace Flow Example
```
User Request -> Frontend -> Backend -> Database
    |              |           |           |
Trace ID: abc123
    |              |           |           |
  Span 1       Span 2      Span 3      Span 4
(total)      (FE proc)   (BE proc)   (DB query)
```

### Tools phổ biến
- Jaeger
- Zipkin
- OpenTelemetry