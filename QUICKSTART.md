# ⚡ Quick Start Guide

Hướng dẫn nhanh để setup và chạy demo trong 15 phút!

## ✅ Prerequisites Check

```bash
# Kiểm tra kubectl
kubectl version --client
kubectl get nodes  # Should show 4 nodes

# Kiểm tra helm
helm version  # Should be v3.x
```

## 🚀 Setup Steps (5 phút)

### 1. Create Namespaces
```bash
kubectl apply -f setup/namespaces.yaml
kubectl get ns
```

### 2. Add Helm Repos
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo add grafana https://grafana.github.io/helm-charts
helm repo update
```

### 3. Install Monitoring Stack
```bash
# Install Prometheus + Grafana (mất ~2-3 phút)
helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --values setup/prometheus-values.yaml \
  --wait

# Install Loki + Promtail (mất ~1-2 phút)
helm install loki grafana/loki-stack \
  --namespace monitoring \
  --values setup/loki-values.yaml \
  --wait

# Check pods
kubectl get pods -n monitoring
```

### 4. Configure Loki Datasource
```bash
kubectl apply -f setup/grafana-datasource-loki.yaml
kubectl rollout restart deployment prometheus-grafana -n monitoring
```

### 5. Get Grafana Password
```bash
kubectl get secret -n monitoring prometheus-grafana \
  -o jsonpath="{.data.admin-password}" | base64 --decode ; echo
# Save this password!
```

## 📱 Deploy Application (3 phút)

### Option A: Use Pre-built Images (Recommended)
```bash
# Deploy tất cả
kubectl apply -f app/mongodb/
kubectl apply -f app/backend/
kubectl apply -f app/frontend/

# Wait for pods to be ready
kubectl get pods -n app -w
# Ctrl+C when all pods are Running
```

### Option B: Build Your Own Images
```bash
# Build and push (need Docker Hub account)
./scripts/build-and-push.sh your-dockerhub-username

# Update image names in app/*/deployment.yaml
# Then deploy as in Option A
```

## 🌐 Access Services (1 phút)

### Terminal 1: Grafana
```bash
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80
```
Open: http://localhost:3000
- User: `admin`
- Pass: (từ step 5 above)

### Terminal 2: Frontend App
```bash
kubectl port-forward -n app svc/frontend 8081:80
```
Open: http://localhost:8081

### Terminal 3: Generate Traffic
```bash
./scripts/generate-traffic.sh
```

## 📊 View in Grafana (3 phút)

1. Login to Grafana (http://localhost:3000)

2. **Import Dashboard:**
   - Click `+` → `Import`
   - Upload `dashboards/01-application-overview.json`
   - Select `Prometheus` datasource
   - Click `Import`

3. **View Logs:**
   - Click `Explore` (compass icon)
   - Select `Loki` datasource
   - Query: `{namespace="app"}`

4. **Test Error Monitoring:**
   - In the app (http://localhost:8081), click "Test Error" button
   - Watch error spike in Grafana dashboard
   - See error logs in Loki

## 🎯 Demo Script (5 phút)

1. **Show Architecture** (1 min)
   - Open `ARCHITECTURE.md` and explain the flow
   - 2 namespaces: monitoring + app
   - Prometheus scrapes metrics, Loki collects logs

2. **Show Application** (1 min)
   - Open frontend (http://localhost:8081)
   - Add some items
   - Show CRUD operations

3. **Show Metrics** (2 min)
   - Open Grafana dashboard
   - Explain each panel
   - Show real-time metrics while traffic generator runs

4. **Show Logs** (1 min)
   - Go to Grafana Explore
   - Query logs with filters
   - Show different log levels

5. **Demo Error Handling** (1 min)
   - Trigger error in app
   - Show error spike in metrics
   - Show error logs in Loki
   - Demonstrate correlation between metrics and logs

## 🧪 Quick Tests

```bash
# Test backend metrics endpoint
kubectl port-forward -n app svc/backend 8080:8080
curl http://localhost:8080/metrics
curl http://localhost:8080/health

# Test items API
curl http://localhost:8080/api/items

# Trigger error
curl http://localhost:8080/api/error-test
```

## 🔍 Verify Everything Works

```bash
# All pods should be Running
kubectl get pods -n monitoring
kubectl get pods -n app

# Check Prometheus targets (should all be UP)
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# Open: http://localhost:9090/targets

# Check logs are flowing to Loki
kubectl logs -n monitoring -l app=promtail --tail=20
```

## ❌ Common Issues

### Pods not starting?
```bash
# Check events
kubectl get events -n app --sort-by='.lastTimestamp'

# Check pod logs
kubectl logs -n app <pod-name>

# Describe pod
kubectl describe pod -n app <pod-name>
```

### No metrics in Grafana?
```bash
# Check ServiceMonitors
kubectl get servicemonitor -n app

# Check if Prometheus discovers targets
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# Go to http://localhost:9090/targets
```

### No logs in Loki?
```bash
# Check Promtail is running
kubectl get pods -n monitoring | grep promtail

# Check Promtail logs
kubectl logs -n monitoring -l app=promtail

# Restart Promtail if needed
kubectl rollout restart daemonset loki-promtail -n monitoring
```

## 🧹 Cleanup

```bash
# Remove application
kubectl delete -f app/ -R

# Remove monitoring
helm uninstall prometheus -n monitoring
helm uninstall loki -n monitoring

# Remove namespaces
kubectl delete -f setup/00-namespaces.yaml
```

## 📚 Next Steps

- [ ] Read detailed [README.md](./README.md) for deep dive
- [ ] Check [ARCHITECTURE.md](./ARCHITECTURE.md) for architecture details
- [ ] Explore [dashboards/README.md](./dashboards/README.md) for more queries
- [ ] Customize values in `setup/*-values.yaml` for your needs

## 💡 Presentation Tips

1. **Start with architecture diagram** - Show how components connect
2. **Live demo is key** - Show real metrics changing as you generate traffic
3. **Trigger errors** - Show how monitoring catches problems
4. **Explain queries** - Show some PromQL and LogQL examples
5. **Discuss trade-offs** - Why these tools? When to use what?

---

**Time Budget:**
- Setup: 5-7 minutes
- Deploy: 3-5 minutes  
- Demo: 5-10 minutes
- Q&A: 5 minutes
- **Total: ~20-30 minutes**

Good luck with your presentation! 🎉