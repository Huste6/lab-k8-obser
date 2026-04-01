#!/bin/bash

# Script deploy alert system cho K8s

set -e

echo "🚀 Deploying Kubernetes Alert System..."
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if App Password is set
echo "⚠️  QUAN TRỌNG: Đảm bảo bạn đã:"
echo "   1. Tạo Gmail App Password tại: https://myaccount.google.com/apppasswords"
echo "   2. Cập nhật password vào setup/prometheus-values.yaml"
echo ""
read -p "Bạn đã setup App Password chưa? (y/n) " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}❌ Vui lòng setup App Password trước!${NC}"
    echo "Xem hướng dẫn tại: alerts/README.md"
    exit 1
fi

echo ""
echo "${GREEN}Step 1: Upgrade Prometheus Stack với AlertManager config...${NC}"
helm upgrade prometheus prometheus-community/kube-prometheus-stack \
  -n monitoring \
  -f ../setup/prometheus-values.yaml \
  --wait

echo ""
echo "${GREEN}Step 2: Deploy PrometheusRule...${NC}"
kubectl apply -f high-cpu-alert.yaml

echo ""
echo "${GREEN}Step 3: Verify deployment...${NC}"
kubectl get prometheusrule -n monitoring pod-high-cpu-alert

echo ""
echo "${GREEN}✅ Alert system deployed successfully!${NC}"
echo ""
echo "📧 Email alerts sẽ được gửi đến: quannghihai@gmail.com"
echo ""
echo "🧪 Để test alert, chạy:"
echo "   ./alerts/test-alert.sh"
echo ""
echo "🔍 Để monitor alerts:"
echo "   kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090"
echo "   Browser: http://localhost:9090/alerts"
echo ""
