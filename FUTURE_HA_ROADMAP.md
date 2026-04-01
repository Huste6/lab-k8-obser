# 🚀 Future HA & Multi-Channel Alerting Roadmap

## 📋 Table of Contents
1. [Overview](#overview)
2. [Phase 1: Multi-Channel Alerting](#phase-1-multi-channel-alerting)
3. [Phase 2: Prometheus HA with Thanos](#phase-2-prometheus-ha-with-thanos)
4. [Phase 3: Loki HA Cluster](#phase-3-loki-ha-cluster)
5. [Phase 4: Grafana HA](#phase-4-grafana-ha)
6. [Configuration Examples](#configuration-examples)
7. [Migration Strategy](#migration-strategy)

---

## 🎯 Overview

### Current State
- ✅ Single Prometheus instance (7d retention)
- ✅ Single Loki instance
- ✅ VictoriaMetrics for long-term metrics
- ✅ AlertManager with Gmail only
- ✅ Single Grafana instance

### Target State (HA)
- 🎯 Prometheus HA with Thanos (unlimited retention)
- 🎯 Loki distributed cluster (6+ pods)
- 🎯 AlertManager HA cluster (3 replicas)
- 🎯 Multi-channel alerting (Slack, PagerDuty, Teams, Email, Webhook)
- 🎯 Grafana HA with shared database

---

## 📢 Phase 1: Multi-Channel Alerting

### Priority: HIGH | Timeline: 1-2 weeks

### 1.1 AlertManager HA Cluster

#### Deployment Config:
```yaml
# alertmanager-ha-values.yaml
alertmanager:
  replicas: 3  # HA cluster
  
  alertmanagerSpec:
    # HA configuration
    clusterAdvertiseAddress: false
    clusterPeers:
    - alertmanager-prometheus-kube-prometheus-alertmanager-0.alertmanager-operated:9094
    - alertmanager-prometheus-kube-prometheus-alertmanager-1.alertmanager-operated:9094
    - alertmanager-prometheus-kube-prometheus-alertmanager-2.alertmanager-operated:9094
    
    # Storage for silences and notifications
    storage:
      volumeClaimTemplate:
        spec:
          storageClassName: standard
          accessModes: ["ReadWriteOnce"]
          resources:
            requests:
              storage: 10Gi
    
    # Resources
    resources:
      requests:
        cpu: 100m
        memory: 128Mi
      limits:
        cpu: 200m
        memory: 256Mi
```

### 1.2 Multi-Channel Receivers

#### AlertManager Config:
```yaml
# alertmanager-config.yaml
global:
  resolve_timeout: 5m
  slack_api_url: 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL'

# Route tree
route:
  receiver: 'default'
  group_by: ['alertname', 'cluster', 'namespace']
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  
  routes:
  # Critical alerts - Multiple channels
  - match:
      severity: critical
    receiver: 'critical-multi-channel'
    group_wait: 10s
    repeat_interval: 1h
  
  # Warning alerts - Slack + Email
  - match:
      severity: warning
    receiver: 'warning-team'
    repeat_interval: 4h
  
  # Info alerts - Slack only
  - match:
      severity: info
    receiver: 'info-slack'
    repeat_interval: 12h

# Receivers
receivers:
# Default
- name: 'default'
  email_configs:
  - to: 'team@example.com'

# Critical alerts - All channels
- name: 'critical-multi-channel'
  # Slack - Incidents channel
  slack_configs:
  - channel: '#incidents'
    title: '🚨 CRITICAL ALERT'
    text: |-
      *Alert:* {{ .GroupLabels.alertname }}
      *Severity:* {{ .CommonLabels.severity }}
      *Namespace:* {{ .CommonLabels.namespace }}
      *Pod:* {{ .CommonLabels.pod }}
      *Description:* {{ .CommonAnnotations.description }}
      *Value:* {{ .CommonAnnotations.value }}
      *Runbook:* {{ .CommonAnnotations.runbook_url }}
    send_resolved: true
    color: 'danger'
  
  # PagerDuty - On-call escalation
  pagerduty_configs:
  - service_key: 'YOUR_PAGERDUTY_SERVICE_KEY'
    description: '{{ .GroupLabels.alertname }}: {{ .CommonAnnotations.summary }}'
    severity: 'critical'
    details:
      firing: '{{ .Alerts.Firing | len }}'
      resolved: '{{ .Alerts.Resolved | len }}'
      namespace: '{{ .CommonLabels.namespace }}'
      pod: '{{ .CommonLabels.pod }}'
  
  # Email
  email_configs:
  - to: 'oncall@example.com,team-lead@example.com'
    headers:
      Subject: '🚨 CRITICAL: {{ .GroupLabels.alertname }}'
    html: |
      <h2>Critical Alert Fired</h2>
      <p><strong>Alert:</strong> {{ .GroupLabels.alertname }}</p>
      <p><strong>Namespace:</strong> {{ .CommonLabels.namespace }}</p>
      <p><strong>Pod:</strong> {{ .CommonLabels.pod }}</p>
      <p><strong>Description:</strong> {{ .CommonAnnotations.description }}</p>
      <p><a href="{{ .CommonAnnotations.dashboard_url }}">View Dashboard</a></p>

# Warning alerts - Slack + Email
- name: 'warning-team'
  slack_configs:
  - channel: '#alerts'
    title: '⚠️ Warning Alert'
    text: |-
      *Alert:* {{ .GroupLabels.alertname }}
      *Namespace:* {{ .CommonLabels.namespace }}
      *Description:* {{ .CommonAnnotations.description }}
    color: 'warning'
  
  email_configs:
  - to: 'team@example.com'
    headers:
      Subject: '⚠️ WARNING: {{ .GroupLabels.alertname }}'

# Info alerts - Slack only
- name: 'info-slack'
  slack_configs:
  - channel: '#monitoring'
    title: 'ℹ️ Info Alert'
    text: '{{ .GroupLabels.alertname }}: {{ .CommonAnnotations.description }}'
    color: 'good'

# MS Teams
- name: 'teams-notifications'
  webhook_configs:
  - url: 'https://outlook.office.com/webhook/YOUR_TEAMS_WEBHOOK'
    send_resolved: true

# Custom webhook
- name: 'custom-webhook'
  webhook_configs:
  - url: 'https://your-api.example.com/alerts'
    send_resolved: true
    http_config:
      bearer_token: 'YOUR_API_TOKEN'
```

### 1.3 Slack Setup

1. **Create Slack App:**
   - Go to https://api.slack.com/apps
   - Create new app → "From scratch"
   - Name: "K8s Alerts"

2. **Enable Incoming Webhooks:**
   - Activate Incoming Webhooks
   - Add New Webhook to Workspace
   - Select channel: #alerts, #incidents
   - Copy Webhook URL

3. **Test Webhook:**
```bash
curl -X POST -H 'Content-type: application/json' \
  --data '{"text":"Test alert from AlertManager"}' \
  https://hooks.slack.com/services/YOUR/WEBHOOK/URL
```

### 1.4 PagerDuty Setup

1. **Create Service:**
   - Services → New Service
   - Integration: Prometheus (Events API v2)
   - Copy Integration Key

2. **Configure Escalation Policy:**
   - On-Call Schedules → Create schedule
   - Escalation Policies → Link to schedule

### 1.5 MS Teams Setup

1. **Add Incoming Webhook:**
   - Teams channel → Connectors → Incoming Webhook
   - Name: "K8s Alerts"
   - Copy webhook URL

---

## 📊 Phase 2: Prometheus HA with Thanos

### Priority: MEDIUM | Timeline: 2-3 weeks

### 2.1 Architecture

```
┌─────────────────────────────────────────────┐
│  Thanos Architecture                        │
├─────────────────────────────────────────────┤
│                                             │
│  Prometheus-1 ──┬── Thanos Sidecar-1       │
│  Prometheus-2 ──┼── Thanos Sidecar-2       │
│  Prometheus-3 ──┴── Thanos Sidecar-3       │
│                        │                    │
│                        ▼                    │
│                    MinIO S3                 │
│                        │                    │
│         ┌──────────────┼──────────────┐     │
│         ▼              ▼              ▼     │
│  Thanos Store   Thanos Compact   Thanos    │
│   (Gateway)     (Downsampling)   Ruler     │
│         │              │              │     │
│         └──────────────┼──────────────┘     │
│                        ▼                    │
│                  Thanos Query               │
│                        │                    │
│                        ▼                    │
│                     Grafana                 │
└─────────────────────────────────────────────┘
```

### 2.2 Thanos Installation

```bash
# Add Bitnami repo
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update

# Install Thanos
helm install thanos bitnami/thanos \
  -f thanos-values.yaml \
  -n monitoring
```

### 2.3 Thanos Values

```yaml
# thanos-values.yaml
objstoreConfig: |-
  type: s3
  config:
    bucket: "thanos-metrics"
    endpoint: "minio.monitoring.svc.cluster.local:9000"
    access_key: "admin"
    secret_key: "minio123"
    insecure: true

# Query component
query:
  enabled: true
  replicaCount: 2
  dnsDiscovery:
    sidecarsService: "prometheus-operated"
    sidecarsNamespace: "monitoring"
  resources:
    requests:
      cpu: 100m
      memory: 256Mi
    limits:
      cpu: 500m
      memory: 512Mi

# Store Gateway - Historical data
storegateway:
  enabled: true
  replicaCount: 2
  persistence:
    enabled: true
    size: 10Gi
  resources:
    requests:
      cpu: 100m
      memory: 256Mi

# Compactor - Downsampling
compactor:
  enabled: true
  retentionResolutionRaw: 30d    # 5m resolution for 30 days
  retentionResolution5m: 180d    # 5m resolution for 6 months
  retentionResolution1h: 0d      # 1h resolution forever
  resources:
    requests:
      cpu: 100m
      memory: 256Mi

# Ruler - Recording & alerting rules
ruler:
  enabled: true
  replicaCount: 2
  alertmanagers:
  - http://alertmanager-operated.monitoring.svc.cluster.local:9093
  config: |-
    groups:
    - name: thanos_rules
      interval: 30s
      rules:
      - alert: ThanosCompactHalted
        expr: thanos_compact_halted{job="thanos-compactor"} == 1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Thanos compactor halted"
```

### 2.4 Update Prometheus for Thanos

```yaml
# prometheus-with-thanos-values.yaml
prometheus:
  prometheusSpec:
    replicas: 3  # HA
    
    # Thanos sidecar
    thanos:
      image: quay.io/thanos/thanos:v0.34.1
      version: v0.34.1
      objectStorageConfig:
        key: objstore.yml
        name: thanos-objstore-config
    
    # Retention - Shorter since Thanos stores long-term
    retention: 15d
    retentionSize: 10GB
    
    # Resources
    resources:
      requests:
        cpu: 200m
        memory: 512Mi
      limits:
        cpu: 1000m
        memory: 2Gi
```

### 2.5 Create MinIO Bucket for Thanos

```bash
# Port-forward to MinIO
kubectl port-forward -n monitoring svc/minio-console 9001:9001

# Login to MinIO Console (admin/minio123)
# Create bucket: thanos-metrics
# Or use mc CLI:

mc alias set myminio http://minio.monitoring.svc.cluster.local:9000 admin minio123
mc mb myminio/thanos-metrics
```

---

## 📝 Phase 3: Loki HA Cluster

### Priority

: MEDIUM | Timeline: 3-4 weeks

### 3.1 Architecture Components

```
Loki Distributed Mode:
├── Distributor   (3 replicas) - Receive logs & route
├── Ingester      (6 replicas) - Buffer & flush chunks
├── Querier       (3 replicas) - Query logs
├── Query Frontend (2 replicas) - Split queries
├── Compactor     (1 replica)  - Compact chunks
└── Index Gateway (2 replicas) - Index queries
```

### 3.2 Install Consul for Ring Coordination

```bash
# Install Consul
helm install consul hashicorp/consul \
  --set global.name=consul \
  --set server.replicas=3 \
  --set server.storage=10Gi \
  -n monitoring
```

### 3.3 Loki Distributed Values

```yaml
# loki-distributed-values.yaml
loki:
  schemaConfig:
    configs:
    - from: 2024-01-01
      store: boltdb-shipper
      object_store: s3
      schema: v12
      index:
        prefix: loki_index_
        period: 24h

  storageConfig:
    boltdb_shipper:
      shared_store: s3
    
    aws:
      s3: s3://admin:minio123@minio.monitoring.svc.cluster.local:9000/loki-chunks
      s3forcepathstyle: true
      endpoint: minio.monitoring.svc.cluster.local:9000
      insecure: true
  
  # Ring configuration
  memberlist:
    enabled: true
    ring:
      kvstore:
        store: consul
        consul:
          host: consul-server.monitoring.svc.cluster.local:8500

# Distributor
distributor:
  replicas: 3
  resources:
    requests:
      cpu: 100m
      memory: 256Mi
    limits:
      cpu: 500m
      memory: 512Mi

# Ingester - Critical component!
ingester:
  replicas: 6
  persistence:
    enabled: true
    size: 20Gi
  
  config:
    chunk_idle_period: 30m
    max_chunk_age: 2h
    chunk_retain_period: 5m
    
    lifecycler:
      ring:
        replication_factor: 3  # HA: 3x replication!
        heartbeat_timeout: 1m
  
  resources:
    requests:
      cpu: 200m
      memory: 512Mi
    limits:
      cpu: 1000m
      memory: 2Gi

# Querier
querier:
  replicas: 3
  resources:
    requests:
      cpu: 100m
      memory: 256Mi

# Query Frontend
queryFrontend:
  replicas: 2
  resources:
    requests:
      cpu: 100m
      memory: 256Mi

# Gateway - Load balancer
gateway:
  enabled: true
  replicas: 2
  service:
    type: ClusterIP
    port: 80
```

### 3.4 Migration Plan: Single → Distributed

```bash
# Step 1: Deploy distributed Loki (parallel to existing)
helm install loki-distributed grafana/loki-distributed \
  -f loki-distributed-values.yaml \
  -n monitoring

# Step 2: Update Promtail to new Loki gateway
kubectl edit configmap loki-promtail -n monitoring
# Change: url: http://loki-distributed-gateway/loki/api/v1/push

# Step 3: Update Grafana datasource
# Point to: http://loki-distributed-query-frontend:3100

# Step 4: Monitor both for 1 week

# Step 5: Uninstall old Loki
helm uninstall loki -n monitoring
```

---

## 📊 Phase 4: Grafana HA

### Priority: LOW | Timeline: 1 week

### 4.1 Grafana HA with Postgres Backend

```yaml
# grafana-ha-values.yaml
grafana:
  replicas: 3
  
  # Shared database for dashboards & users
  database:
    type: postgres
    host: postgres.monitoring.svc.cluster.local:5432
    name: grafana
    user: grafana
    password: grafana123
  
  # Session storage in database (not filesystem)
  persistence:
    enabled: false  # Don't use local storage
  
  resources:
    requests:
      cpu: 100m
      memory: 256Mi
    limits:
      cpu: 300m
      memory: 512Mi
  
  # Datasources
  datasources:
    datasources.yaml:
      apiVersion: 1
      datasources:
      - name: Thanos
        type: prometheus
        url: http://thanos-query:9090
        isDefault: true
      - name: Loki
        type: loki
        url: http://loki-distributed-query-frontend:3100
```

### 4.2 Deploy Postgres for Grafana

```bash
helm install postgres bitnami/postgresql \
  --set auth.username=grafana \
  --set auth.password=grafana123 \
  --set auth.database=grafana \
  --set primary.persistence.size=10Gi \
  -n monitoring
```

---

## 🔄 Migration Strategy

### Timeline Overview

```
Month 1: Multi-Channel Alerting
├── Week 1-2: Setup Slack, PagerDuty, Teams
└── Week 3-4: AlertManager HA + Testing

Month 2: Prometheus HA with Thanos
├── Week 1-2: Install Thanos components
└── Week 3-4: Migration & validation

Month 3: Loki HA
├── Week 1-2: Deploy Loki distributed
└── Week 3-4: Migration & monitoring

Month 4: Grafana HA (Optional)
└── Week 1: Postgres + Grafana HA
```

### Risk Mitigation

1. **Run Parallel Systems:**
   - Deploy new HA systems alongside existing
   - Monitor both for 1-2 weeks
   - Gradual traffic shift

2. **Rollback Plan:**
   - Keep old configs in git
   - Document rollback steps
   - Test rollback procedure

3. **Monitoring Monitoring:**
   - Alert on monitoring system health
   - Dashboard for observability stack itself

---

## 📋 Checklist

### Phase 1: Alerting ✅
- [ ] Deploy AlertManager HA (3 replicas)
- [ ] Configure Slack webhooks
- [ ] Configure PagerDuty integration
- [ ] Configure MS Teams webhooks
- [ ] Configure Email SMTP
- [ ] Test all notification channels
- [ ] Create runbooks for alerts
- [ ] Document escalation procedures

### Phase 2: Prometheus & Thanos ✅
- [ ] Create MinIO bucket for Thanos
- [ ] Deploy Thanos components
- [ ] Configure Prometheus sidecars
- [ ] Update Grafana datasource
- [ ] Test query deduplication
- [ ] Verify downsampling works
- [ ] Monitor storage usage

### Phase 3: Loki HA ✅
- [ ] Deploy Consul cluster
- [ ] Deploy Loki distributed components
- [ ] Update Promtail configuration
- [ ] Migrate Grafana datasource
- [ ] Test write path (logs ingestion)
- [ ] Test read path (queries)
- [ ] Monitor ring health

### Phase 4: Grafana HA (Optional) ✅
- [ ] Deploy Postgres database
- [ ] Migrate dashboards to Postgres
- [ ] Deploy Grafana HA
- [ ] Test dashboard persistence
- [ ] Test user sessions
- [ ] Load balancer configuration

---

## 📊 Estimated Costs

### Current Setup
- MinIO: 50Gi local storage
- Prometheus: 5Gi PVC
- Loki: 5Gi PVC
- **Total:** ~60Gi

### HA Setup
- MinIO: 200Gi (Thanos + Loki + replication)
- Prometheus: 3x 10Gi = 30Gi
- Loki Ingesters: 6x 20Gi = 120Gi
- Consul: 3x 10Gi = 30Gi
- Postgres: 10Gi
- **Total:** ~390Gi

### Resource Requirements
- **CPU:** +2 cores
- **Memory:** +6Gi RAM
- **Network:** Higher inter-pod traffic

---

## 🎯 Success Metrics

1. **Availability:**
   - ✅ No single point of failure
   - ✅ Zero downtime deployments
   - ✅ < 1min recovery time

2. **Alert Delivery:**
   - ✅ < 30s notification latency
   - ✅ 99.9% delivery success rate
   - ✅ No duplicate alerts

3. **Query Performance:**
   - ✅ < 1s for recent queries (15d)
   - ✅ < 5s for historical queries (> 30d)
   - ✅ Handles 1000+ queries/min

4. **Data Retention:**
   - ✅ Metrics: Unlimited (with downsampling)
   - ✅ Logs: 90 days (configurable)
   - ✅ No data loss during failures

---

## 📚 References

- [Thanos Documentation](https://thanos.io/tip/thanos/quick-tutorial.md/)
- [Loki Distributed](https://grafana.com/docs/loki/latest/fundamentals/architecture/)
- [AlertManager HA](https://prometheus.io/docs/alerting/latest/alertmanager/#high-availability)
- [Grafana HA Setup](https://grafana.com/docs/grafana/latest/setup-grafana/set-up-grafana-live/)

---

**Next Steps:** Start with Phase 1 (Multi-Channel Alerting) as it provides immediate value with minimal infrastructure changes! 🚀
