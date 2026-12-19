#!/bin/bash
# Dados do usuário (User Data) das 3 instâncias EC2 (Ubuntu 24.04).
# Roda uma vez, na primeira inicialização, e deixa o Docker e o Git prontos.
apt-get update -y
apt-get install -y docker.io git
systemctl enable --now docker
usermod -aG docker ubuntu
