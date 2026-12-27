---
title: An Ansible practice lab on Docker, with one master and two slaves
date: 2026-12-27
tags:
  - ansible
  - docker
  - docker-compose
  - ssh
  - devops
summary: How my ansible_learning repository builds a small control node and two managed nodes with Docker Compose, how the SSH key setup works, and the rough edges I found when re-reading it.
repo: https://github.com/Aravind-Murugan/ansible_learning
draft: false
---

I wanted somewhere to practise Ansible without renting servers, so I built a small lab out of
containers. The repository is
[ansible_learning](https://github.com/Aravind-Murugan/ansible_learning). This post walks through what
is in it and, because I re-read every file before writing this, a few things I would fix.

The lab is **one master and two slave nodes**, all Ubuntu 22.04 containers on their own Docker
network. The master has Ansible installed and controls the other two over SSH, which is the same shape
as a real control node managing remote servers.

## What is in the repository

| Path | What it does |
| --- | --- |
| `docker-compose.yml` | Builds and starts the three containers and the network. |
| `docker/dockerFile.ansible_master` | Master image: Ubuntu, `openssh-server`, Python 3, `sshpass`, Ansible installed with `pip3`, plus an SSH key pair for the `ansible` user. |
| `docker/dockerFile.ansible_slave` | Slave image: the same base without Ansible and without a key pair. |
| `ansible/config/ansible.cfg` | Points Ansible at the inventory and turns off host key checking. |
| `ansible/config/hosts_entry` | The inventory file. |
| `ansible/playbooks/ping_slaves.yml` | A small playbook that prints each slave's hostname. |
| `ansible/scripts/ansible_configuration.sh` | Copies the master's SSH key to every node and tests the connections. |
| `doc/Notes.md` | My working notes, which overlap heavily with the README. |

## The network

Compose creates a bridge network called `ansible_net` (`172.30.0.0/24`) and gives every container a
fixed address, so the inventory never has to guess:

| Container | Address |
| --- | --- |
| `ansible_master_node` | `172.30.0.10` |
| `ansible_slave_node_1` | `172.30.0.11` |
| `ansible_slave_node_2` | `172.30.0.12` |

Container names and hostnames are the same as the service names. The inventory uses those names as
`ansible_host`, and Docker's internal DNS on a user-defined network resolves them.

## How the configuration reaches the master

The inventory and settings are small:

```ini
# ansible.cfg
[defaults]
inventory = /etc/ansible/hosts_entry
host_key_checking = False
interpreter_python = /usr/bin/python3
```

```ini
# hosts_entry
[master]
ansible_master_node ansible_host=ansible_master_node ansible_user=ansible

[slave_nodes]
ansible_slave_node_1 ansible_host=ansible_slave_node_1 ansible_user=ansible
ansible_slave_node_2 ansible_host=ansible_slave_node_2 ansible_user=ansible

[all:vars]
ansible_python_interpreter=/usr/bin/python3
```

The master's Dockerfile has `COPY ansible /etc/ansible`, but the Compose file then mounts
`./ansible/config` over `/etc/ansible`. At runtime the bind mount hides the copied folder, which is
why `/etc/ansible/hosts_entry` and `ansible.cfg` are found directly in `/etc/ansible`. A side benefit
is that I can edit the inventory on my machine and the running container sees the change at once. The
playbooks and scripts folders are mounted the same way, under `/home/ansible`.

## Passwordless SSH

Ansible needs to log in to the slaves without asking for a password. The script
`ansible_configuration.sh` does that in three steps, using a small `execute_command` wrapper that
prints each command and stops on the first failure:

1. Use `sshpass` with `ssh-copy-id` to copy the master's public key to the master itself and to both
   slaves.
2. Open a test SSH connection to each slave.
3. Run `ansible all -m ping`, then `ansible master -m ping` and `ansible slave_nodes -m ping`.

Ansible's `ping` module is not an ICMP ping. It logs in over SSH, checks that Python is usable on the
far side and answers `pong`, so a green result proves the whole path works.

## Running it

The commands are adapted from the repository's README and notes (I use the `docker compose` spelling
throughout; the README mixes it with `docker-compose`):

```bash
docker compose build --no-cache
docker compose up -d

docker exec ansible_master_node /bin/bash -c "chmod +x /home/ansible/scripts/ansible_configuration.sh"
docker exec ansible_master_node /bin/bash -c "sh /home/ansible/scripts/ansible_configuration.sh"

docker exec -it ansible_master_node /bin/bash   # work inside the control node
docker compose down                              # tear the lab down
```

## Rough edges I found on re-reading

Writing this made me read the repo as a stranger would, and a few things do not line up:

- **The sample playbook targets the wrong group.** `ping_slaves.yml` says `hosts: slaves`, but the
  inventory group is `slave_nodes`. The README even notes it should be changed. As committed, Ansible
  would report that no hosts matched. The fix is one word.
- **The README describes more than the playbook does.** It lists four steps, including collecting the
  hostnames into a list. The playbook has a single `debug` task that prints each hostname.
- **The README's file tree lists a `Notes.txt` that is not in the repository.** The notes live in
  `doc/Notes.md`.

## This is a lab, not a pattern to copy

Several choices are only acceptable because the containers are disposable and never leave my machine:

- the `ansible` user has a throwaway password, written into the Dockerfiles, and passwordless `sudo`;
- `sshd` allows root login and password authentication;
- host key checking is switched off;
- the master's SSH key has no passphrase.

On real servers I would use key-only logins, a locked-down `sshd_config`, host key checking left on
and secrets kept out of the image. Nothing here should be reused outside a local lab.

## Where I would take it next

These are ideas, not things the repository already does:

- Fix the `hosts:` line in the playbook, then run it with
  `ansible-playbook /home/ansible/playbooks/ping_slaves.yml`.
- Pass the password to the setup script as an environment variable instead of keeping it in files.
- Add a second playbook that changes something, such as installing a package, to practise idempotence
  by running it twice.
