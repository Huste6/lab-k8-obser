# Kubernetes CPU Alert Setup

## 📋 Tổng quan

Alert system này sẽ gửi email thông báo khi pod sử dụng CPU vượt ngưỡng cho phép:
- **Warning**: CPU > 80% trong 2 phút
- **Critical**: CPU > 95% trong 1 phút

## 🔐 Bước 1: Tạo Gmail App Password

Vì Gmail không cho phép dùng password thường, bạn cần tạo App Password:

### Cách tạo App Password:

1. Truy cập: https://myaccount.google.com/apppasswords
2. Đăng nhập với tài khoản Gmail: **quannghihai@gmail.com**
3. Nhập tên app: `Kubernetes AlertManager`
4. Click **Create**
5. Google sẽ hiển thị 16 ký tự password (vd: `abcd efgh ijkl mnop`)
6. **Copy password này** (chỉ hiện 1 lần duy nhất!)

### Cập nhật password vào config:

Mở file `setup/prometheus-values.yaml` và thay thế:

```yaml
smtp_auth_password: 'YOUR_GMAIL_APP_PASSWORD'
```

Thành:

```yaml
smtp_auth_password: 'abcdefghijklmnop'  # 16 ký tự không có dấu cách
```

⚠️ **Lưu ý**: Bỏ hết dấu cách trong App Password!

## 🚀 Bước 2: Deploy Alert System

### 2.1. Upgrade Prometheus Stack với AlertManager config

```bash
# Upgrade Prometheus với config mới
helm upgrade prometheus prometheus-community/kube-prometheus-stack \
  -n monitoring \
  -f setup/prometheus-values.yaml
```

### 2.2. Deploy PrometheusRule

```bash
# Apply alert rule
kubectl apply -f alerts/high-cpu-alert.yaml

# Verify rule đã được tạo
kubectl get prometheusrule -n monitoring
```

### 2.3. Kiểm tra AlertManager

```bash
# Port-forward AlertManager UI
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-alertmanager 9093:9093

# Truy cập: http://localhost:9093
```

## 🧪 Bước 3: Test Alert

Tạo một pod test để trigger alert:

```bash
# Tạo pod test với CPU stress
kubectl run cpu-stress-test \
  --image=polinux/stress \
  --restart=Never \
  --namespace=app \
  --requests='cpu=100m,memory=128Mi' \
  --limits='cpu=200m,memory=256Mi' \
  -- stress --cpu 2 --timeout 300s
```

Pod này sẽ:
- Use 100% CPU của limits (vượt 80% threshold)
- Trigger alert sau 2 phút
- Gửi email đến **quannghihai@gmail.com**

## 📧 Email Notification Format

Bạn sẽ nhận email với format:

```
Subject: 🚨 [K8s Alert] HighPodCPU

Alert: HighPodCPU
Namespace: app
Pod: cpu-stress-test
Severity: warning
Description: Pod cpu-stress-test trong namespace app đang sử dụng 95% CPU...
Time: 2026-02-07T10:30:00Z
```

## 🔍 Monitoring Commands

```bash
# Xem active alerts
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# Browser: http://localhost:9090/alerts

# Xem AlertManager config
kubectl get secret -n monitoring alertmanager-prometheus-kube-prometheus-alertmanager \
  -o jsonpath='{.data.alertmanager\.yaml}' | base64 -d

# Xem logs của AlertManager
kubectl logs -n monitoring -l app.kubernetes.io/name=alertmanager -f
```

## 🐛 Troubleshooting

### Email không được gửi:

1. **Kiểm tra App Password**:
   ```bash
   kubectl get secret -n monitoring alertmanager-prometheus-kube-prometheus-alertmanager \
     -o jsonpath='{.data.alertmanager\.yaml}' | base64 -d | grep smtp_auth_password
   ```

2. **Kiểm tra AlertManager logs**:
   ```bash
   kubectl logs -n monitoring -l app.kubernetes.io/name=alertmanager | grep -i error
   ```

3. **Test SMTP connection** từ pod:
   ```bash
   kubectl run smtp-test --image=alpine -n monitoring --rm -it -- sh
   # Trong pod:
   apk add --no-cache curl
   curl -v --ssl-reqd \
     --url 'smtp://smtp.gmail.com:587' \
     --mail-from 'alertmanager@kubernetes.local' \
     --mail-rcpt 'quannghihai@gmail.com' \
     --user 'quannghihai@gmail.com:YOUR_APP_PASSWORD'
   ```

### Alert không trigger:

1. **Kiểm tra PrometheusRule đã load**:
   ```bash
   kubectl get prometheusrule -n monitoring pod-high-cpu-alert -o yaml
   ```

2. **Kiểm tra PromQL query** trong Prometheus UI:
   ```promql
   (sum(rate(container_cpu_usage_seconds_total{container!="", pod!=""}[5m])) by (namespace, pod, container) 
   / 
   sum(container_spec_cpu_quota{container!="", pod!=""}/container_spec_cpu_period{container!="", pod!=""}) by (namespace, pod, container)) * 100
   ```

3. **Xem Prometheus logs**:
   ```bash
   kubectl logs -n monitoring -l app.kubernetes.io/name=prometheus -f
   ```

## 📝 Tùy chỉnh Alert

### Thay đổi CPU threshold:

Edit [high-cpu-alert.yaml](high-cpu-alert.yaml):

```yaml
expr: |
  ... > 80  # Thay 80 thành threshold mong muốn (50, 70, 90...)
```

### Thay đổi thời gian chờ:

```yaml
for: 2m  # Thay đổi từ 2m -> 5m, 10m...
```

### Thêm email receivers:

Edit [prometheus-values.yaml](../setup/prometheus-values.yaml):

```yaml
receivers:
- name: 'email-notifications'
  email_configs:
  - to: 'quannghihai@gmail.com'
  - to: 'another-email@gmail.com'  # Thêm email mới
```

## 🔗 Resources

- [Prometheus Alerting Rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)
- [AlertManager Configuration](https://prometheus.io/docs/alerting/latest/configuration/)
- [Gmail App Passwords](https://support.google.com/mail/answer/185833)
