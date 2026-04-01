# 🚀 Quick Start Guide - Multi-Channel Alerting

## 📋 Phase 1: Add Slack Notifications (30 minutes)

### Step 1: Create Slack Webhook (5 min)

1. Go to https://api.slack.com/apps
2. Click "Create New App" → "From scratch"
3. Name: `K8s Alerts`, select workspace
4. Go to "Incoming Webhooks" → Turn ON
5. Click "Add New Webhook to Workspace"
6. Select channel: `#alerts`
7. Copy webhook URL (starts with `https://hooks.slack.com/...`)

### Step 2: Update AlertManager Config (10 min)

Create file: `alerts/alertmanager-slack.yaml`

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: alertmanager-slack-webhook
  namespace: monitoring
type: Opaque
stringData:
  slack-webhook-url: "https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: alertmanager-config-slack
  namespace: monitoring
data:
  alertmanager.yml: |
    global:
      resolve_timeout: 5m
      slack_api_url_file: /etc/alertmanager/secrets/slack-webhook-url
    
    route:
      receiver: 'default'
      group_by: ['alertname', 'cluster', 'namespace']
      group_wait: 30s
      group_interval: 5m
      repeat_interval: 4h
      
      routes:
      # Critical → Slack + Email
      - match:
          severity: critical
        receiver: 'slack-critical'
        group_wait: 10s
        repeat_interval: 1h
      
      # Warning → Slack only
      - match:
          severity: warning
        receiver: 'slack-warning'
    
    receivers:
    - name: 'default'
      email_configs:
      - to: 'quannghihai@gmail.com'
        send_resolved: true
    
    - name: 'slack-critical'
      slack_configs:
      - channel: '#alerts'
        title: '🚨 CRITICAL ALERT'
        text: |-
          *Alert:* {{ .GroupLabels.alertname }}
          *Severity:* {{ .CommonLabels.severity }}
          *Namespace:* {{ .CommonLabels.namespace }}
          *Pod:* {{ .CommonLabels.pod }}
          *Description:* {{ .CommonAnnotations.description }}
          
          *Dashboard:* <{{ .CommonAnnotations.dashboard_url }}|View Dashboard>
        send_resolved: true
        color: 'danger'
      
      email_configs:
      - to: 'quannghihai@gmail.com'
        headers:
          Subject: '🚨 CRITICAL: {{ .GroupLabels.alertname }}'
        send_resolved: true
    
    - name: 'slack-warning'
      slack_configs:
      - channel: '#alerts'
        title: '⚠️ Warning Alert'
        text: |-
          *Alert:* {{ .GroupLabels.alertname }}
          *Namespace:* {{ .CommonLabels.namespace }}
          *Description:* {{ .CommonAnnotations.description }}
        color: 'warning'
        send_resolved: true
```

### Step 3: Apply Configuration (5 min)

```bash
# Apply secret and configmap
kubectl apply -f alerts/alertmanager-slack.yaml

# Update Prometheus Operator to use new config
# Edit prometheus-values.yaml and upgrade
helm upgrade prometheus prometheus-community/kube-prometheus-stack \
  -f prometheus-values.yaml \
  -n monitoring
```

### Step 4: Test Alert (10 min)

```bash
# Test 1: Send test alert directly to AlertManager
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-alertmanager 9093:9093

# In another terminal, send test alert:
curl -X POST http://localhost:9093/api/v2/alerts -H 'Content-Type: application/json' -d '[
  {
    "labels": {
      "alertname": "TestAlert",
      "severity": "warning",
      "namespace": "app",
      "pod": "test-pod"
    },
    "annotations": {
      "description": "This is a test alert from AlertManager",
      "summary": "Test notification"
    }
  }
]'

# Test 2: Trigger real CPU alert
kubectl apply -f alerts/stress-frontend-cpu.sh
```

---

## 📱 Add More Channels

### PagerDuty Integration

```yaml
- name: 'pagerduty-oncall'
  pagerduty_configs:
  - service_key: 'YOUR_PAGERDUTY_SERVICE_KEY'
    description: '{{ .GroupLabels.alertname }}: {{ .CommonAnnotations.summary }}'
    severity: '{{ .CommonLabels.severity }}'
```

### MS Teams Integration

```yaml
- name: 'teams-notifications'
  webhook_configs:
  - url: 'https://outlook.office.com/webhook/YOUR_TEAMS_WEBHOOK'
    send_resolved: true
```

### Custom Webhook

```yaml
- name: 'custom-api'
  webhook_configs:
  - url: 'https://your-api.example.com/alerts'
    send_resolved: true
    http_config:
      bearer_token: 'YOUR_API_TOKEN'
```

---

## 🎯 Testing Checklist

- [ ] Slack receives test alert
- [ ] Alert shows in Slack channel
- [ ] "Resolved" message appears when alert clears
- [ ] Critical alerts go to correct channel
- [ ] Warning alerts have different color
- [ ] Dashboard links work in Slack
- [ ] Email still works as backup

---

## 📊 Advanced: Routing by Team

```yaml
route:
  receiver: 'default'
  group_by: ['alertname']
  
  routes:
  # Frontend team
  - match:
      namespace: app
      app: frontend
    receiver: 'team-frontend'
    group_wait: 30s
  
  # Backend team
  - match:
      namespace: app
      app: backend
    receiver: 'team-backend'
    group_wait: 30s
  
  # Database team
  - match:
      namespace: app
      app: mongodb
    receiver: 'team-database'
    group_wait: 30s

receivers:
- name: 'team-frontend'
  slack_configs:
  - channel: '#team-frontend'
    title: '🌐 Frontend Alert'
  
- name: 'team-backend'
  slack_configs:
  - channel: '#team-backend'
    title: '⚙️ Backend Alert'
  
- name: 'team-database'
  slack_configs:
  - channel: '#team-database'
    title: '🗄️ Database Alert'
```

---

## 🔧 Troubleshooting

### Slack not receiving alerts?

```bash
# Check AlertManager logs
kubectl logs -n monitoring alertmanager-prometheus-kube-prometheus-alertmanager-0 -f

# Check if webhook URL is correct
kubectl get secret alertmanager-slack-webhook -n monitoring -o yaml

# Test webhook manually
curl -X POST -H 'Content-type: application/json' \
  --data '{"text":"Test from kubectl"}' \
  https://hooks.slack.com/services/YOUR/WEBHOOK/URL
```

### Verify AlertManager config

```bash
# Get current config
kubectl exec -n monitoring alertmanager-prometheus-kube-prometheus-alertmanager-0 \
  -- cat /etc/alertmanager/config/alertmanager.yaml

# Check AlertManager status
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-alertmanager 9093:9093
# Open: http://localhost:9093/#/status
```

### Check alert routing

```bash
# Port-forward AlertManager UI
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-alertmanager 9093:9093

# Open: http://localhost:9093
# Go to "Status" → See routing tree
```

---

## 📈 Monitoring Your Monitoring

Create alerts for monitoring system itself:

```yaml
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: monitoring-health
  namespace: monitoring
spec:
  groups:
  - name: monitoring
    interval: 30s
    rules:
    # AlertManager down
    - alert: AlertManagerDown
      expr: up{job="alertmanager"} == 0
      for: 5m
      labels:
        severity: critical
      annotations:
        description: "AlertManager has been down for 5 minutes"
        summary: "AlertManager is down"
    
    # Prometheus down
    - alert: PrometheusDown
      expr: up{job="prometheus"} == 0
      for: 5m
      labels:
        severity: critical
      annotations:
        description: "Prometheus has been down for 5 minutes"
        summary: "Prometheus is down"
    
    # Too many alerts
    - alert: TooManyAlerts
      expr: count(ALERTS{alertstate="firing"}) > 20
      for: 5m
      labels:
        severity: warning
      annotations:
        description: "More than 20 alerts are firing"
        summary: "Alert storm detected"
```

---

## 🎓 Best Practices

### 1. Alert Fatigue Prevention
- ✅ Set appropriate `repeat_interval` (4-12h)
- ✅ Group related alerts together
- ✅ Use proper severity levels
- ✅ Don't alert on every small issue

### 2. Notification Routing
```
Critical → PagerDuty + Slack + Email (immediate)
Warning → Slack + Email (can wait)
Info → Slack only (FYI)
```

### 3. Alert Templates
- ✅ Include runbook links
- ✅ Add dashboard links
- ✅ Show current value
- ✅ Explain impact

### 4. Team Ownership
- ✅ Route alerts to responsible team
- ✅ Use team-specific Slack channels
- ✅ Document escalation paths
- ✅ Define SLOs/SLAs

---

## 📚 Next Steps

After Slack is working:

1. **Week 2:** Add PagerDuty for critical alerts
2. **Week 3:** Deploy AlertManager HA (3 replicas)
3. **Week 4:** Add MS Teams for management updates
4. **Month 2:** Implement Prometheus HA with Thanos
5. **Month 3:** Migrate to Loki distributed

---

## 💡 Example Alert Messages

### Slack Critical Alert:
```
🚨 CRITICAL ALERT

Alert: HighPodCPU
Severity: critical
Namespace: app
Pod: backend-54bfc98945-6n94z
Description: Pod CPU usage is above 80% for more than 2 minutes
Current Value: 87%

Dashboard: View Dashboard
Runbook: View Runbook
```

### Slack Warning Alert:
```
⚠️ Warning Alert

Alert: PodMemoryHigh
Namespace: app
Description: Pod is using 75% of memory limit

View in Grafana
```

### Slack Resolved:
```
✅ RESOLVED

Alert: HighPodCPU
Namespace: app
Pod: backend-54bfc98945-6n94z
Duration: 15m 32s
Resolved at: 2024-01-01 10:32:00
```

---

**Ready to start? Follow Step 1 and you'll have Slack alerts in 30 minutes!** 🚀
