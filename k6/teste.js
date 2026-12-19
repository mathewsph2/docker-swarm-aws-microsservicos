// Teste de carga com k6: 50 usuários virtuais durante 30 segundos.
// Uso (em qualquer máquina com Docker):
//   docker run --rm -i -e URL=http://<IP>:<PORTA>/ grafana/k6 run - < teste.js
import http from 'k6/http';
import { check } from 'k6';

export const options = { vus: 50, duration: '30s' };

export default function () {
  const r = http.get(__ENV.URL);
  check(r, {
    'status 200': (x) => x.status === 200,
    'gravou no banco': (x) => x.body.includes('successfully'),
  });
}
