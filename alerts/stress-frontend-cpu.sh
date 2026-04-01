#!/bin/bash

# Script stress CPU trực tiếp trong frontend pod

set -e

echo "🔥 Creating CPU stress in Frontend pod..."
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Get frontend pod name
FRONTEND_POD=$(kubectl get pods -n app -l app=frontend -o jsonpath='{.items[0].metadata.name}')

if [ -z "$FRONTEND_POD" ]; then
    echo -e "${RED}❌ Không tìm thấy frontend pod${NC}"
    exit 1
fi

echo -e "${GREEN}Found pod: $FRONTEND_POD${NC}"
echo ""

# Stop old stress processes first
echo "🧹 Cleaning up old stress processes..."
kubectl exec -n app $FRONTEND_POD -- pkill yes 2>/dev/null || true
sleep 1

# Create CPU stress - chạy 8 processes để đẩy CPU lên cao
echo -e "${GREEN}Starting CPU stress with 8 processes...${NC}"

for i in {1..8}; do
  kubectl exec -n app $FRONTEND_POD -- sh -c "yes > /dev/null &" > /dev/null 2>&1 &
done

sleep 2

echo ""  
echo -e "${GREEN}✅ CPU stress started!${NC}"
echo ""
echo "Pod: ${YELLOW}$FRONTEND_POD${NC}"
echo "Processes: ${YELLOW}8 x 'yes' commands${NC}"
echo ""
echo "⏳ Alert sẽ trigger sau ~2-3 phút khi CPU > 80%"
echo "📧 Email sẽ được gửi đến: quannghihai@gmail.com"
echo ""
echo "📊 Monitor CPU:"
echo "   watch 'kubectl top pod -n app | grep frontend'"
echo ""
echo "🔍 Xem alerts:"
echo "   kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090"
echo "   Browser: http://localhost:9090/alerts"
echo ""
echo "🧹 Để dừng stress:"
echo "   kubectl exec -n app $FRONTEND_POD -- pkill yes"
echo "   Hoặc: kubectl delete pod $FRONTEND_POD -n app"
echo ""
