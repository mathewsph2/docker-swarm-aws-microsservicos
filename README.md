# 🐳 Toshiro Shibakita na AWS: Docker Swarm na prática com microsserviços

Reprodução e evolução do projeto **[Toshiro Shibakita](https://github.com/denilsonbonatti/toshiro-shibakita)**, criado por Denilson Bonatti para o desafio *"Docker: utilização prática em cenários de microsserviços"* do bootcamp **Accenture – Desenvolvimento Java & Cloud** da [DIO](https://www.dio.me).

Uma aplicação PHP que grava no MySQL roda em **10 réplicas** distribuídas por um cluster **Docker Swarm** de 3 instâncias EC2. O código é compartilhado entre os nós via **NFS**, e um **proxy NGINX** balanceia as requisições. Um teste de carga com **k6** compara o cluster com um contêiner único.

![AWS](https://img.shields.io/badge/AWS-EC2-FF9900?logo=amazonwebservices&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Swarm-2496ED?logo=docker&logoColor=white)
![NGINX](https://img.shields.io/badge/NGINX-proxy-009639?logo=nginx&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-5.7-4479A1?logo=mysql&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-7.2-777BB4?logo=php&logoColor=white)
![k6](https://img.shields.io/badge/k6-load%20test-7D64FF?logo=k6&logoColor=white)

## 🏁 Resultado

Mesma carga (50 usuários simultâneos durante 30 s), antes e depois do cluster:

| Métrica | 1 contêiner | Cluster Swarm + NGINX | Diferença |
| --- | --- | --- | --- |
| Requisições | 16.359 | **35.334** | **2,2× mais** |
| Vazão | ~544 req/s | **~1.177 req/s** | **+116%** |
| Tempo médio de resposta | 91,6 ms | **41,9 ms** | **−54%** |
| p(95) | 103,4 ms | **70,2 ms** | **−32%** |
| Falhas | 0% | 0% | igual |
| Contêineres que atenderam | 1 | **10** | |

## 📁 Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| [`app/index.php`](app/index.php) | Página PHP que grava uma linha no MySQL com o hostname do contêiner. A senha fica como `SUA_SENHA_AQUI` |
| [`app/banco.sql`](app/banco.sql) | Cria a tabela `dados` |
| [`proxy/nginx.conf`](proxy/nginx.conf) | Balanceador na porta 4500, com os IPs privados dos 3 nós |
| [`proxy/dockerfile`](proxy/dockerfile) | Imagem do NGINX com o `nginx.conf` embutido |
| [`k6/teste.js`](k6/teste.js) | Script do teste de carga, com 50 usuários por 30 s |
| [`infra/user-data.sh`](infra/user-data.sh) | User Data das instâncias EC2, que instala o Docker e o Git |
| [`prints/`](prints/) | Evidências de cada etapa, com os cliques destacados e os dados sensíveis borrados |

## 🧭 Etapas

| # | Etapa | # | Etapa |
| --- | --- | --- | --- |
| 1 | [Security Group](#-etapa-1-security-group) | 7 | [Cluster Swarm](#-etapa-7-iniciando-o-cluster-swarm) |
| 2 | [3 instâncias EC2](#-etapa-2-criar-as-3-instâncias-ec2) | 8 | [Serviço com 10 réplicas](#-etapa-8-criando-um-serviço-no-cluster-aws-1) |
| 3 | [Acesso e Docker](#-etapa-3-acessar-as-instâncias-e-conferir-o-docker) | 9 | [Volume compartilhado com NFS](#-etapa-9-replicando-o-volume-com-nfs) |
| 4 | [MySQL](#-etapa-4-contêiner-mysql-aws-1) | 10 | [Proxy NGINX](#-etapa-10-proxy-nginx-aws-1) |
| 5 | [Aplicação PHP](#-etapa-5-aplicação-php-em-um-contêiner-aws-1) | 11 | [Teste de carga no cluster](#-etapa-11-estressando-o-cluster) |
| 6 | [Teste de carga no contêiner](#-etapa-6-estressando-o-contêiner) | 12 | [Limpeza](#-etapa-12-limpeza-economizar-crédito) |

---

## 🗺️ Arquitetura

```text
                        Teste de carga (k6) / navegador
                                   │
                         IP público aws-1 :4500
                                   │
                        ┌──────────▼──────────┐
                        │  NGINX (proxy-app)  │  round-robin
                        └──┬────────┬──────┬──┘
                           │:80     │:80   │:80
          ┌────────────────▼┐  ┌────▼─────────┐  ┌▼─────────────┐
          │ aws-1 (manager) │  │ aws-2 worker │  │ aws-3 worker │
          │ réplicas PHP    │  │ réplicas PHP │  │ réplicas PHP │
          │ MySQL :3306     │  │              │  │              │
          │ NFS server      │◄─┤ NFS client   │  │ NFS client   ├─► volume "app"
          └─────────────────┘  └──────────────┘  └──────────────┘    compartilhado
                     ▲ Docker Swarm (10 réplicas de web-server) ▲
```

## 🧾 Dados do ambiente

> ⚠️ O **IP público muda** a cada nova sessão do Learner Lab. O IP privado não muda.

| Nó | Papel | Tipo | IP privado | IP público |
| --- | --- | --- | --- | --- |
| aws-1 | 👑 Manager + MySQL + NFS + NGINX | t3.small | 172.31.31.200 | 52.72.143.218 |
| aws-2 | 🔧 Worker | t3.small | 172.31.18.202 | 18.209.15.159 |
| aws-3 | 🔧 Worker | t3.small | 172.31.28.47 | 3.80.121.165 |

> 🔐 A senha do MySQL **não** está neste repositório. Nos comandos, ela fica na variável `$SENHA` do terminal (ver Etapa 4).

---

## ✅ Etapa 0: Download do projeto

**Objetivo:** ter os arquivos do projeto para estudar e adaptar.

1. Download do repositório https://github.com/denilsonbonatti/toshiro-shibakita (Code → Download ZIP).
2. Os arquivos adaptados estão nas pastas `app/` e `proxy/` deste repositório.
3. No servidor aws-1, os mesmos arquivos são baixados com `git clone` do repositório original (Etapa 4).

| Arquivo | Para que serve |
| --- | --- |
| `banco.sql` | Cria a tabela `dados` no banco `meubanco` |
| `index.php` | Página que grava uma linha aleatória na tabela, junto com o hostname do contêiner |
| `nginx.conf` | Configuração do proxy/balanceador na porta 4500 |
| `dockerfile` | Gera a imagem do NGINX com o `nginx.conf` dentro |

---

## ✅ Etapa 1: Security Group

**Objetivo:** liberar as portas da aplicação e a comunicação entre os 3 nós.

**Console:** EC2 → Rede e segurança → **Security groups** → **Criar grupo de segurança**

- **Nome:** `toshiro-sg` (a AWS não aceita nomes começando com `sg-`)
- **Descrição:** `Desafio Toshiro Shibakita - Docker Swarm` (obrigatória)
- **VPC:** a default

**Regras de entrada (criação):**

| Tipo | Porta | Origem | Para quê |
| --- | --- | --- | --- |
| SSH | 22 | 0.0.0.0/0 | Acesso via EC2 Instance Connect |
| HTTP | 80 | 0.0.0.0/0 | Aplicação PHP |
| TCP personalizado | 4500 | 0.0.0.0/0 | Proxy NGINX |

**Depois de criado**, editar as regras de entrada e adicionar:

| Tipo | Porta | Origem | Para quê |
| --- | --- | --- | --- |
| Todo o tráfego | Tudo | `toshiro-sg` (o próprio grupo) | Swarm (2377, 7946, 4789), NFS (2049, 111, mountd) e MySQL (3306) só entre os nós |

> 💡 Usar o próprio security group como origem libera o tráfego **só entre as instâncias** do grupo. MySQL, Swarm e NFS não ficam expostos para a internet.

📸 **Prints:**

**1.1** Menu **Security groups** (1) → botão **Criar grupo de segurança** (2):

![Lista de security groups](prints/01a-security-groups-lista.png)

**1.2** Nome (1), descrição (2) e as 3 regras de entrada: SSH (3), HTTP (4) e TCP 4500 (5):

![Criar security group](prints/01b-security-group-criar.png)

**1.3** Grupo criado (1) com as 3 regras. Próximo clique: **Editar regras de entrada** (2):

![Security group criado](prints/01c-security-group-criado.png)

**1.4** **Adicionar regra** (1) → **Todo o tráfego** com origem o próprio grupo (2) → **Salvar regras** (3):

![Regra de tráfego interno](prints/01d-regra-trafego-interno.png)

> ⚠️ O aviso amarelo sobre `0.0.0.0/0` é esperado: as portas 22, 80 e 4500 ficam abertas de propósito para o teste de carga e o acesso pelo navegador. Num ambiente real, o SSH ficaria restrito ao IP de quem administra.

---

## ✅ Etapa 2: Criar as 3 instâncias EC2

**Console:** EC2 → Instâncias → **Executar instâncias**

| Campo | Valor |
| --- | --- |
| Nome | `aws-node` (renomear depois para aws-1, aws-2, aws-3) |
| AMI | **Ubuntu Server 24.04 LTS** |
| Tipo | `t3.small` |
| Par de chaves | `vockey` |
| Rede → Sub-rede | escolher uma fixa, ex.: `us-east-1b` (as 3 na mesma zona) |
| Atribuir IP público automaticamente | **Habilitar** |
| Firewall | Selecionar grupo existente → `toshiro-sg` |
| Armazenamento | 8 GiB gp3 (padrão) |
| Número de instâncias (painel da direita) | **3** |

**Detalhes avançados → Dados do usuário** (instala o Docker na criação):

```bash
#!/bin/bash
apt-get update -y
apt-get install -y docker.io git
systemctl enable --now docker
usermod -aG docker ubuntu
```

📸 **Prints:**

**2.1** O console sugere o Ubuntu 26.04 por padrão. Ao trocar para o **24.04 LTS** (1), aparece um aviso de que algumas configurações serão substituídas. Como rede e disco ainda não foram configurados, basta **Confirmar alterações** (2):

![Trocar AMI](prints/02a-trocar-ami-confirmar.png)

**2.2** AMI **Ubuntu 24.04** (1), tipo **t3.small** (2, cerca de US$ 0,0208/h no Linux), par de chaves **vockey** (3) e **3 instâncias** no resumo (4):

![Tipo, chave e quantidade](prints/02b-tipo-chave-quantidade.png)

**2.3** Rede: sub-rede em **us-east-1b** (1), **IP público habilitado** (2), **grupo existente** (3) → `toshiro-sg` (4):

![Configurações de rede](prints/02c-configuracoes-rede.png)

**2.4** Script em **Dados do usuário** (1), que instala o Docker e o Git na primeira inicialização → **Executar instância** (2):

![Dados do usuário](prints/02d-dados-do-usuario.png)

**2.5** As 3 instâncias foram lançadas com sucesso (1) → **Visualizar todas as instâncias** (2):

![Instâncias lançadas](prints/02e-instancias-lancadas.png)

**2.6** Instâncias renomeadas para **aws-1, aws-2, aws-3** (1), todas **Executando** (2), com o IP público de cada uma (3):

![Instâncias renomeadas](prints/02f-instancias-renomeadas.png)

Depois de criadas, renomear as 3 instâncias para **aws-1**, **aws-2** e **aws-3** (lápis na coluna Name) e preencher a tabela de dados do ambiente.

📸 **Prints:** `prints/02-instancias-executando.png`

---

## ✅ Etapa 3: Acessar as instâncias e conferir o Docker

**Console:** selecionar a instância → **Conectar** → aba **EC2 Instance Connect** → **Conectar**.

Em **cada** nó (trocando o nome):

```bash
sudo -i
hostnamectl set-hostname aws-1    # aws-2 / aws-3 nos outros
exec bash                          # recarrega o prompt com o novo nome
cloud-init status                  # "status: done" = o script de Dados do usuário terminou
docker --version
docker ps
hostname -I                        # o primeiro IP é o IP privado do nó
```

> 💡 O hostname é importante: é o nome que aparece depois no `docker node ls`.

📸 **Prints:**

**3.1** Marcar o **aws-1** (1) → seta do botão **Conectar** (2) → **Conectar** (3):

![Conectar aws-1](prints/03a-conectar-aws-1.png)

**3.2** Aba **No navegador da web** (1) → **Conexão de instância do EC2** (2) → IP público IPv4 (3) → **Conectar** (4). O status **3/3 verificações aprovadas** confirma que a instância está saudável:

![EC2 Instance Connect](prints/03b-instance-connect.png)

**3.3** Nome de usuário **ubuntu** (1), o padrão das AMIs Ubuntu → **Conectar** (2):

![Usuário ubuntu](prints/03c-usuario-ubuntu.png)

**3.4** Terminal do aws-1 aberto no navegador. O IP privado aparece na tela de boas-vindas (1) e no rodapé (3). Com `sudo -i` (2), o prompt passa de `ubuntu@` para `root@`:

![Terminal aws-1](prints/03d-terminal-aws-1-root.png)

**3.5** Hostname trocado para **aws-1** (1), script de Dados do usuário concluído com `status: done` (2) e **Docker 29.1.3** instalado (3):

![aws-1 hostname e Docker](prints/03e-aws-1-hostname-docker.png)

**3.6** O mesmo processo para o **aws-2** (1) → **Conectar** (2, 3), numa aba nova do navegador:

![Conectar aws-2](prints/03f-conectar-aws-2.png)

**3.7** aws-2: hostname trocado (1), `status: done` (2), Docker 29.1.3 (3) e IP privado `172.31.18.202` (4):

![aws-2 hostname e Docker](prints/03g-aws-2-hostname-docker.png)

**3.8** aws-3: hostname trocado (1), `status: done` (2), Docker 29.1.3 (3) e IP privado `172.31.28.47` (4):

![aws-3 hostname e Docker](prints/03h-aws-3-hostname-docker.png)

> 🔐 **Melhoria possível:** o próprio console sugere restringir a porta 22 à faixa de IPs do EC2 Instance Connect em `us-east-1` (`18.206.107.24/29`), em vez de `0.0.0.0/0`. Assim, o SSH só aceita conexões vindas do console da AWS.

---

## ✅ Etapa 4: Contêiner MySQL (aws-1)

Guardar a senha numa variável do terminal, sem que ela apareça na tela nem nos prints:

```bash
read -s -p "Senha do MySQL: " SENHA; echo
```

> 💡 **Melhoria em relação à aula:** a senha não fica escrita nos comandos nem no histórico do terminal. Se o terminal for fechado, a variável se perde: basta rodar o `read` de novo.

```bash
docker run -d --name mysql-A \
  -e MYSQL_ROOT_PASSWORD="$SENHA" \
  -e MYSQL_DATABASE=meubanco \
  -p 3306:3306 \
  --mount type=volume,src=data,dst=/var/lib/mysql \
  mysql:5.7
```

| Parte | O que faz |
| --- | --- |
| `-e MYSQL_ROOT_PASSWORD` | Senha do usuário root do banco |
| `-e MYSQL_DATABASE=meubanco` | Cria o banco `meubanco` ao subir |
| `-p 3306:3306` | Publica a porta do MySQL no nó |
| `--mount type=volume,src=data` | Os dados ficam no volume `data` e sobrevivem se o contêiner for removido |

Baixar o projeto no servidor e criar a tabela:

```bash
cd ~
git clone https://github.com/denilsonbonatti/toshiro-shibakita.git
cd toshiro-shibakita
docker exec -i mysql-A mysql -uroot -p"$SENHA" meubanco < banco.sql
docker exec mysql-A mysql -uroot -p"$SENHA" meubanco -e "SHOW TABLES; DESCRIBE dados;"
```

📸 **Prints:**

**4.1** Senha guardada com `read -s`, que não mostra o que é digitado (1), e o `docker run` do MySQL usando `$SENHA` (2):

![Senha e docker run](prints/04a-senha-e-docker-run-mysql.png)

**4.2** A imagem `mysql:5.7` ainda não existia no nó e foi baixada do Docker Hub (1, 2). O código longo no final é o ID do contêiner criado (3):

![Pull do MySQL](prints/04b-mysql-pull-e-container.png)

**4.3** `mysql-A` rodando com a porta 3306 publicada (1), projeto baixado com `git clone` (2), `banco.sql` executado (3) e a tabela `dados` criada com as 6 colunas (4):

![Tabela dados criada](prints/04c-mysql-tabela-dados.png)

---

## ✅ Etapa 5: Aplicação PHP em um contêiner (aws-1)

Ajustar o `index.php` com o **IP privado do aws-1** e a senha (só no servidor, sem commitar a senha):

No original, o `index.php` traz o IP do servidor do professor (`54.234.153.24`) e uma senha de exemplo. O `sed` troca os dois sem abrir o editor e sem mostrar a senha na tela:

```bash
cd ~/toshiro-shibakita
sed -i "s/54.234.153.24/172.31.31.200/; s/Senha123/$SENHA/" index.php
grep -n 'servername =' index.php      # confere o IP sem exibir a senha
```

> ⚠️ Se a senha tiver `/` ou `&`, o `sed` interpreta errado. Nesse caso, edite com `nano index.php`.

> 📁 O [`app/index.php`](app/index.php) **deste repositório** já vem com o IP do aws-1 e usa o marcador `SUA_SENHA_AQUI`. Para usá-lo, basta `sed -i "s/SUA_SENHA_AQUI/$SENHA/" index.php`.

Criar o volume `app`, copiar a página e subir o contêiner:

```bash
docker volume create app
cp index.php /var/lib/docker/volumes/app/_data/
docker run -dt --name web-server -p 80:80 \
  --mount type=volume,src=app,dst=/app/ \
  webdevops/php-apache:alpine-php7
```

**Teste:** abrir `http://<IP_PUBLICO_AWS1>/` no navegador e recarregar algumas vezes.

```bash
docker exec -it mysql-A mysql -uroot -p"$SENHA" meubanco -e "SELECT * FROM dados;"
```

📸 **Prints:**

**5.1** `sed` trocando o IP e a senha no `index.php` (1) e `grep` confirmando o IP privado do aws-1 (2):

![sed no index.php](prints/05a-sed-index-php.png)

**5.2** Volume `app` criado com o `index.php` dentro (1), contêiner `web-server` criado a partir da imagem `webdevops/php-apache:alpine-php7` (2) e os 2 contêineres rodando: `web-server` na porta 80 e `mysql-A` na 3306 (3):

![Contêiner web-server](prints/05b-web-server-container.png)

**5.3** Acesso pelo IP público do aws-1 (1): o PHP 7.2.27 respondeu e gravou um registro no MySQL (2):

![Página PHP](prints/05c-pagina-php-navegador.png)

**5.4** `SELECT` na tabela `dados` (1): cada recarga da página gravou uma linha, todas com o **mesmo Host** `851cb8dbdd28`, que é o ID do único contêiner `web-server` (2):

![SELECT com um host](prints/05d-select-dados-um-host.png)

---

## ✅ Etapa 6: Estressando o contêiner

> 💡 **Mudança em relação à aula:** em vez do Loader.io, que exige cadastro e um arquivo de verificação no servidor, o teste usa o **[k6](https://k6.io)** da Grafana Labs. Ele é open source e roda num contêiner Docker, sem instalar nada.

O k6 roda no **aws-3**, que ainda está livre, e dispara contra o aws-1.

**aws-3:** criar o script do teste:

```bash
cat > ~/teste.js <<'EOF'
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
EOF
```

| Parte | O que faz |
| --- | --- |
| `vus: 50` | 50 usuários virtuais acessando ao mesmo tempo |
| `duration: '30s'` | Durante 30 segundos, sem parar |
| `__ENV.URL` | O endereço vem de fora (`-e URL=...`), então o mesmo script serve para o teste do cluster |
| `check(...)` | Confere se cada resposta veio com status 200 e se o PHP gravou no banco |

**aws-3:** rodar o teste:

```bash
docker run --rm -i -e URL=http://172.31.31.200/ grafana/k6 run - < ~/teste.js
```

**aws-1:** conferir quantas linhas foram gravadas, e por qual contêiner:

```bash
docker exec mysql-A mysql -uroot -p"$SENHA" meubanco -e "SELECT Host, COUNT(*) AS total FROM dados GROUP BY Host;"
```

> Com um contêiner só, **todas as linhas têm o mesmo Host**.

📸 **Prints:**

**6.1** Script `teste.js` criado no aws-3 (1), k6 executado contra o IP privado do aws-1 (2) e a imagem `grafana/k6` baixada (3):

![Script e execução do k6](prints/06a-k6-script-e-run.png)

**6.2** Relatório do k6: nenhum check falhou (1), tempo médio de resposta de 91,6 ms (2), 16.359 requisições a cerca de 544 por segundo, sem nenhuma falha (3), e o teste completo com 50 usuários por 30 s (4):

![Resultado do k6](prints/06b-k6-resultado-container.png)

**6.3** Contagem por Host no MySQL (1): **um único Host** gravou 16.362 linhas, ou seja, as 16.359 do teste mais as 3 da Etapa 5 (2):

![Contagem com um host](prints/06c-count-um-host.png)

### 📊 Resultado: 1 contêiner (linha de base)

| Métrica | Valor |
| --- | --- |
| Usuários simultâneos | 50 |
| Duração | 30 s |
| Requisições | 16.359 |
| Vazão | ~544 req/s |
| Tempo médio de resposta | 91,6 ms |
| p(95) | 103,43 ms |
| Falhas | 0% |
| Contêineres que atenderam | **1** (`851cb8dbdd28`) |

---

## ✅ Etapa 7: Iniciando o cluster Swarm

Remover o contêiner avulso (ele ocupa a porta 80 que o serviço vai usar):

```bash
docker rm -f web-server
```

**aws-1:**

```bash
docker swarm init --advertise-addr <IP_PRIVADO_AWS1>
```

O comando imprime um `docker swarm join --token ...`. Rodar **esse comando** no **aws-2** e no **aws-3** (como root).

**aws-1:**

```bash
docker node ls
```

📸 **Prints:**

**7.1** Contêiner avulso removido para liberar a porta 80 (1), Swarm iniciado com o aws-1 como **manager** (2) e o comando de `join` gerado para os workers (3). O token foi borrado, porque ele dá acesso ao cluster:

![Swarm init](prints/07a-swarm-init.png)

**7.2** aws-2 entrou no cluster como **worker** (1):

![Join aws-2](prints/07b-join-aws-2.png)

**7.3** aws-3 entrou no cluster como **worker** (1):

![Join aws-3](prints/07c-join-aws-3.png)

**7.4** `docker node ls` (1): os 3 nós estão `Ready` e `Active`, com o aws-1 como **Leader** (2), marcado com `*` por ser o nó atual. Todos rodam o Docker 29.1.3:

![docker node ls](prints/07d-docker-node-ls.png)

| Nó | Papel | Como ler a linha |
| --- | --- | --- |
| aws-1 | 👑 Manager (Leader) | `*` = nó onde o comando foi rodado |
| aws-2 | 🔧 Worker | `MANAGER STATUS` vazio = worker |
| aws-3 | 🔧 Worker | `MANAGER STATUS` vazio = worker |

---

## ✅ Etapa 8: Criando um serviço no cluster (aws-1)

```bash
docker service create --name web-server --replicas 10 -dt -p 80:80 \
  --mount type=volume,src=app,dst=/app/ \
  webdevops/php-apache:alpine-php7

docker service ps web-server
```

> 💡 O Swarm distribui as 10 réplicas entre os 3 nós. Com o **routing mesh**, a porta 80 responde em **qualquer** nó, mesmo nos que não têm réplica.

📸 **Prints:**

**8.1** Serviço `web-server` criado com 10 réplicas (1). O Swarm decidiu em qual nó cada uma roda (2), e todas estão `Running` (3):

![docker service ps](prints/08a-service-ps-10-replicas.png)

| Nó | Papel | Réplicas | Quais |
| --- | --- | --- | --- |
| aws-1 | 👑 Manager | 3 | 1, 5, 8 |
| aws-2 | 🔧 Worker | 4 | 2, 3, 9, 10 |
| aws-3 | 🔧 Worker | 3 | 4, 6, 7 |

> 💡 O manager também roda réplicas: no Swarm, por padrão, ele também trabalha como worker.

---

## ✅ Etapa 9: Replicando o volume com NFS

Nos workers, o volume `app` está vazio: o `index.php` só existe no aws-1. O NFS resolve isso.

**aws-2: ver o problema antes de resolver:**

```bash
ls -la /var/lib/docker/volumes/app/_data
```

**aws-1 (servidor):**

```bash
apt-get install -y nfs-server
echo "/var/lib/docker/volumes/app/_data 172.31.0.0/16(rw,sync,subtree_check)" >> /etc/exports
exportfs -ar
showmount -e
```

> 🔐 **Melhoria em relação à aula:** a aula exporta a pasta para `*` (qualquer máquina). Aqui, o export só aceita IPs da VPC (`172.31.0.0/16`), além da proteção que o security group já dá.

**aws-2 e aws-3 (clientes):**

```bash
apt-get install -y nfs-common
mkdir -p /var/lib/docker/volumes/app/_data
mount -o v3 172.31.31.200:/var/lib/docker/volumes/app/_data /var/lib/docker/volumes/app/_data
ls /var/lib/docker/volumes/app/_data     # deve mostrar o index.php
```

**aws-1:** recriar as réplicas para que enxerguem a pasta montada:

```bash
docker service update --force web-server
```

> 💡 **Melhoria em relação à aula:** as réplicas criadas **antes** do `mount` continuam vendo a pasta antiga (vazia). O `--force` recria as réplicas, e as novas já enxergam o NFS.

📸 **Prints:**

**9.1** O problema: no aws-2, o volume `app` (1) está **vazio**, com só `.` e `..` (2). As réplicas desse nó não têm o `index.php`:

![Volume vazio no aws-2](prints/09a-volume-vazio-aws-2.png)

**9.2** aws-1: pasta adicionada ao `/etc/exports` e exportada (1). O `showmount` confirma que ela está liberada só para a VPC `172.31.0.0/16` (2):

![NFS server e showmount](prints/09b-nfs-server-showmount.png)

**9.3** aws-2: pasta do aws-1 montada via NFS (1). Agora o `index.php` aparece no volume do worker (2):

![Mount NFS no aws-2](prints/09c-mount-nfs-aws-2.png)

**9.4** aws-3: a mesma montagem (1), e o `index.php` também aparece (2):

![Mount NFS no aws-3](prints/09d-mount-nfs-aws-3.png)

**9.5** aws-1: `docker service update --force` (1) recriou as 10 réplicas, uma a uma (2), até o serviço convergir (3). As réplicas novas já enxergam o volume compartilhado:

![Service update force](prints/09e-service-update-force.png)

### 🔁 Sobrevivendo a um reinício (melhoria)

No Learner Lab, as instâncias **param quando a sessão acaba**. Sem estes ajustes, ao voltar, o NFS não estaria montado e o MySQL não subiria sozinho.

**aws-2 e aws-3:** montar o NFS automaticamente no boot:

```bash
echo "172.31.31.200:/var/lib/docker/volumes/app/_data /var/lib/docker/volumes/app/_data nfs vers=3,_netdev 0 0" >> /etc/fstab
mount -a && df -h | grep app
```

**aws-1:** reiniciar o MySQL automaticamente com o Docker:

```bash
docker update --restart unless-stopped mysql-A
```

**9.6** aws-2: linha adicionada ao `/etc/fstab` e `mount -a` (1). O `df` confirma a pasta do aws-1 montada (2):

![fstab aws-2](prints/09f-fstab-aws-2.png)

**9.7** aws-3: o mesmo ajuste (1, 2):

![fstab aws-3](prints/09g-fstab-aws-3.png)

**9.8** aws-1: política de reinício `unless-stopped` aplicada ao `mysql-A` (1):

![Restart policy MySQL](prints/09h-mysql-restart-policy.png)

---

## ✅ Etapa 10: Proxy NGINX (aws-1)

Criar a pasta do proxy e o `nginx.conf` com os **IPs privados dos 3 nós** (o original traz os IPs do ambiente do professor):

```bash
mkdir -p /proxy && cd /proxy
cat > nginx.conf <<'EOF'
http {
    upstream all {
        server 172.31.31.200:80;
        server 172.31.18.202:80;
        server 172.31.28.47:80;
    }
    server {
        listen 4500;
        location / {
            proxy_pass http://all/;
        }
    }
}
events { }
EOF
cat nginx.conf
```

| Bloco | O que faz |
| --- | --- |
| `upstream all` | Grupo de servidores chamado **all**, com os IPs privados dos 3 nós na porta 80 |
| `listen 4500` | O NGINX escuta na **porta 4500** |
| `proxy_pass http://all/` | Toda requisição que chega é repassada para o grupo **all**, em round-robin |
| `events { }` | Bloco obrigatório no NGINX, mesmo vazio |

Gerar a imagem com o `dockerfile` do projeto e subir o proxy:

```bash
cp ~/toshiro-shibakita/dockerfile .
docker build -t proxy-app .
docker run -dti --name my-proxy-app --restart unless-stopped -p 4500:4500 proxy-app
docker ps
```

> 💡 `--restart unless-stopped`: o proxy volta sozinho se a instância reiniciar (melhoria em relação à aula).

**Teste:** abrir `http://52.72.143.218:4500/` e recarregar várias vezes.

📸 **Prints:**

**10.1** `nginx.conf` conferido com o `cat`: upstream com os 3 IPs privados (1), escuta na porta 4500 (2) e repasse para o grupo `all` (3):

![nginx.conf](prints/10a-nginx-conf.png)

**10.2** Imagem `proxy-app` gerada a partir do `nginx` oficial com o `nginx.conf` copiado (1), contêiner iniciado com restart automático (2) e rodando na porta 4500 (3). As réplicas `web-server.*` do aws-1 e o `mysql-A` aparecem logo abaixo:

![Build e run do proxy](prints/10b-docker-build-run-proxy.png)

**10.3** Acesso pela porta **4500** (1): a requisição passou pelo NGINX, chegou a uma réplica do Swarm e gravou no MySQL (2):

![Página na porta 4500](prints/10c-pagina-porta-4500.png)

---

## ✅ Etapa 11: Estressando o cluster

O mesmo script `teste.js` da Etapa 6, agora apontando para o **proxy na porta 4500**.

**aws-3:**

```bash
docker run --rm -i -e URL=http://172.31.31.200:4500/ grafana/k6 run - < ~/teste.js
```

> ⚠️ O aws-3 agora também roda réplicas do serviço, então o k6 divide a CPU com elas. Para o objetivo do teste (provar a distribuição), isso não atrapalha.

**aws-1:** conferir a distribuição:

```bash
docker exec mysql-A mysql -uroot -p"$SENHA" meubanco -e "SELECT Host, COUNT(*) AS total FROM dados GROUP BY Host ORDER BY total DESC;"
```

> ✅ **Resultado esperado:** vários Hosts diferentes (um por réplica), o que prova o balanceamento entre o NGINX e o Swarm. O Host `851cb8dbdd28`, com 16.362 linhas, é o contêiner único da Etapa 6.

📸 **Prints:**

**11.1** k6 disparado contra o proxy na porta 4500 (1), com 50 usuários virtuais em execução (2):

![k6 contra o cluster](prints/11a-k6-cluster-run.png)

**11.2** Relatório: nenhum check falhou (1), tempo médio de **41,93 ms** (2), **35.334 requisições** a ~1.177 por segundo, sem falhas (3), e o teste completo (4):

![Resultado do k6 no cluster](prints/11b-k6-resultado-cluster.png)

**11.3** Distribuição por Host (1):

![Contagem por host no cluster](prints/11c-count-por-host-cluster.png)

| Grupo | Hosts | Linhas | O que é |
| --- | --- | --- | --- |
| (2) | `851cb8dbdd28` | 16.362 | O contêiner único das Etapas 5 e 6 |
| (3) | **10 Hosts diferentes** | de 2.779 a 4.121 cada, 35.343 no total | As **10 réplicas** do serviço `web-server`, atendendo o teste pelo NGINX |
| (4) | 3 Hosts | 1 cada | As 3 réplicas originais do aws-1 (as únicas com o `index.php` antes do NFS). Cada uma atendeu 1 acesso antes de ser recriada pelo `--force` |

> 💡 As 10 réplicas somam 35.343 linhas: as 35.334 do k6 mais 9 recargas feitas no navegador pela porta 4500. A carga ficou **bem distribuída**, com cada réplica atendendo entre 8% e 12% do total.

### 📊 Comparação: 1 contêiner × cluster

| Métrica | 1 contêiner (Etapa 6) | Cluster Swarm + NGINX (Etapa 11) | Diferença |
| --- | --- | --- | --- |
| Usuários simultâneos | 50 | 50 | igual |
| Duração | 30 s | 30 s | igual |
| Requisições | 16.359 | **35.334** | **2,2× mais** |
| Vazão | ~544 req/s | **~1.177 req/s** | **+116%** |
| Tempo médio de resposta | 91,6 ms | **41,9 ms** | **−54%** |
| p(95) | 103,4 ms | **70,2 ms** | **−32%** |
| Falhas | 0% | 0% | igual |
| Contêineres que atenderam | 1 | **10** | |

> 🏁 **Conclusão:** com a mesma carga, o cluster atendeu mais que o dobro de requisições e respondeu em menos da metade do tempo. É o ganho de **escalar horizontalmente**, que é a promessa dos microsserviços: em vez de comprar um servidor maior (como o Dell da história do Toshiro), distribui-se a carga entre várias réplicas.

---

## ✅ Etapa 12: Limpeza (economizar crédito)

1. EC2 → Instâncias → marcar aws-1, aws-2, aws-3 → **Estado da instância → Encerrar**.
2. Depois que encerrarem: Security groups → excluir `toshiro-sg`.

---

## 🚀 Melhorias aplicadas

| Melhoria | Onde | Por quê |
| --- | --- | --- |
| Tráfego interno liberado só entre as instâncias do próprio security group | Etapa 1 | MySQL, Swarm e NFS não ficam expostos para a internet |
| Docker e Git instalados via **User Data** | Etapa 2 | As 3 máquinas já nascem prontas, sem instalação manual |
| Senha do MySQL numa variável (`read -s`) e aplicada com `sed` | Etapas 4 e 5 | A senha não aparece na tela, nos prints, no histórico nem no GitHub |
| Export NFS restrito à VPC (`172.31.0.0/16`) em vez de `*` | Etapa 9 | Só máquinas da rede interna podem montar o volume |
| `docker service update --force` depois do `mount` | Etapa 9 | As réplicas criadas antes do NFS continuavam vendo a pasta vazia |
| NFS no `/etc/fstab` e `--restart unless-stopped` no MySQL e no proxy | Etapas 9 e 10 | O ambiente volta sozinho depois que a sessão do Learner Lab para as instâncias |
| **k6** no lugar do Loader.io, com script reutilizável | Etapas 6 e 11 | Sem cadastro, sem arquivo de verificação, e o mesmo script mede os dois cenários |
| Consulta `GROUP BY Host` e tabela comparativa de métricas | Etapas 6 e 11 | Prova a distribuição da carga com números, não só visualmente |
| Prints com e-mail, ID da conta e token do Swarm borrados | Todas | O repositório é público |

## 📚 Aprendizados

- **Escalar horizontalmente funciona:** com a mesma carga, 10 réplicas em 3 máquinas pequenas atenderam 2,2× mais requisições, com metade do tempo de resposta de um contêiner só.
- **O Swarm decide onde cada réplica roda**, e o routing mesh faz a porta publicada responder em qualquer nó do cluster.
- **Volume Docker é local de cada nó.** Num cluster, o conteúdo compartilhado precisa de algo como o NFS, e as réplicas já em execução precisam ser recriadas para enxergar a montagem.
- **Detalhes de segurança custam pouco:** security group por referência, export NFS restrito e segredos fora do código e dos prints.
- **Ambientes de laboratório reiniciam:** `fstab` e políticas de restart evitam refazer passos a cada sessão.
