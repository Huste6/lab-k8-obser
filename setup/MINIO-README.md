# MinIO Integration for Loki

## 📦 Components

- **MinIO**: 50Gi PersistentVolume, Standalone mode
- **Credentials**: admin / minio123
- **Buckets**: loki-chunks, loki-ruler (auto-created by Helm)

## 🚀 Access MinIO Console

```bash
# Port-forward to MinIO Console
kubectl port-forward -n monitoring svc/minio-console 9001:9001

# Or port-forward to MinIO API
kubectl port-forward -n monitoring svc/minio 9000:9000
```

**MinIO Console:** http://localhost:9001  
**MinIO API:** http://localhost:9000  
**Login:** admin / minio123

## 📋 Deployment

### 1. Deploy MinIO
```bash
helm repo add minio https://charts.min.io/
helm install minio minio/minio -f minio-values.yml -n monitoring --create-namespace
```

> ✅ Buckets `loki-chunks` và `loki-ruler` sẽ được tạo tự động!

### 2. Update Loki to use MinIO
```bash
helm upgrade loki grafana/loki-stack -f loki-values-minio.yaml -n monitoring
```

### 3. Verify Setup
```bash
# Check MinIO pod
kubectl get pods -n monitoring -l release=minio

# Port-forward and verify buckets in Console
kubectl port-forward -n monitoring svc/minio-console 9001:9001
# Login at http://localhost:9001 (admin/minio123)
```

## 📊 Architecture

```
Apps → Promtail ──→ Loki ──→ MinIO (S3 Storage)
Apps → Prometheus ──→ VictoriaMetrics
All  ──→ Grafana
```

## 📁 Files

| File | Purpose |
|------|---------|
| `minio-values.yml` | MinIO Helm values (includes auto-bucket creation) |
| `loki-values-minio.yaml` | Loki with S3/MinIO config |
