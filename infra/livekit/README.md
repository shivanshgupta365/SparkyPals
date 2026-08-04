# Production LiveKit SFU

This directory is a dedicated Linux-VM deployment for SparkyPals voice and
video. It deliberately uses host networking; port-mapped Docker on macOS is a
development convenience and cannot advertise production WebRTC candidates.

## Host requirements

- Compute-optimized Linux VM with a public IPv4 address and at least 10 Gbps
  networking for the 500-participant acceptance run.
- DNS records for `RTC_DOMAIN` and `TURN_DOMAIN` pointing at the VM.
- A trusted certificate for `TURN_DOMAIN` mounted as `fullchain.pem` and
  `privkey.pem` in `TURN_CERT_DIR`.
- Firewall ingress: TCP 80, 443, 7881, and 5349; UDP 3478 and 50000-60000.
- Keep TCP 6789 and 6380 private. Prometheus should scrape them through a
  private network or localhost agent.
- Host socket buffers:

```bash
sudo sysctl -w net.core.rmem_max=5000000
sudo sysctl -w net.core.wmem_max=5000000
```

Persist those values through the host's normal `sysctl.d` mechanism before a
public beta.

## Start

```bash
export RTC_DOMAIN=rtc.example.com
export TURN_DOMAIN=turn.example.com
export TURN_CERT_DIR=/etc/letsencrypt/live/turn.example.com
export LIVEKIT_API_KEY=replace-with-random-key
export LIVEKIT_API_SECRET=replace-with-at-least-32-random-characters
docker compose -f infra/livekit/docker-compose.production.yml config --quiet
docker compose -f infra/livekit/docker-compose.production.yml up -d
```

Configure the web token service with the same key and secret and with
`LIVEKIT_URL=wss://$RTC_DOMAIN`. Never put the secret in a desktop build.

## Acceptance

Run the capacity test from one or more separate load-generator VMs so generator
CPU and bandwidth do not distort the SFU result:

```bash
LIVEKIT_URL=wss://rtc.example.com \
LIVEKIT_API_KEY=... \
LIVEKIT_API_SECRET=... \
LOAD_DURATION=5m \
npm run test:capacity:livekit -- audio
```

Repeat with `video`. The validator fails on incomplete subscriptions, ICE
timeouts, NaN throughput, or packet loss above the configured threshold even
when the LiveKit CLI itself exits with status zero.
