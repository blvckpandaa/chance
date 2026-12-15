#!/usr/bin/env bash
# Provision/renew exactly one Chance hostname on an already connected Docker edge.
set -euo pipefail
umask 077
host=${1:?Pass the Chance hostname}
case "$host" in
  chance2live.uz|api.chance2live.uz) ;;
  *) echo "Unexpected hostname" >&2; exit 2 ;;
esac
proxy=${CHANCE_PROXY:?Set the name of the edge proxy container}
root=${CHANCE_ROOT:-/opt/chance}
here=$(cd "$(dirname "$0")" && pwd)
mount=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/etc/letsencrypt"}}{{.Source}}{{end}}{{end}}' "$proxy")
test -n "$mount"
edge="$mount/chance"
site="$edge/sites/$host.conf"
webroot="$edge/webroot"
test -f "$site" && test -d "$webroot/.well-known/acme-challenge" || exit 2
exec 9>"$root/tls.lock"
flock -n 9 || exit 1
docker exec "$proxy" nginx -t
# A random probe confirms HTTP-01 actually reaches our own virtual host.
nonce=$(openssl rand -hex 18)
probe="$webroot/.well-known/acme-challenge/$nonce"
trap 'unlink "$probe"' EXIT
printf '%s' "$nonce" > "$probe"
chmod 644 "$probe"
if [[ "${2:-}" == "--local-check" ]]; then
  test "$(curl -fsS --max-time 8 --resolve "$host:80:127.0.0.1" "http://$host/.well-known/acme-challenge/$nonce")" = "$nonce"
  echo "$host local HTTP-01 OK"
  exit
fi
test "$(curl -fsS --max-time 10 "http://$host/.well-known/acme-challenge/$nonce")" = "$nonce"
install -d -m 700 "$root/acme" "$edge/$host"
docker run --rm --name "chance-acme-$host" \
  -v "$root/acme:/etc/letsencrypt" -v "$webroot:/var/www/chance" \
  certbot/certbot certonly --non-interactive --agree-tos --register-unsafely-without-email \
  --keep-until-expiring --webroot -w /var/www/chance --cert-name "$host" -d "$host"
live="$root/acme/live/$host"
openssl x509 -noout -in "$live/fullchain.pem" -checkhost "$host" -checkend 86400
old="$root/tls-previous/$host"
install -d -m 700 "$old"
cp "$site" "$old/proxy.conf"
route="location /"
if [[ "$host" == api.* ]]; then
    route="location = / { return 302 /api/health/; } location / { return 404; } location /api/"
fi
sed -e "s/__HOST__/$host/g" -e "s|__ROUTE__|$route|" "$here/chance-https.conf.template" > "$site.new"
if cmp -s "$live/fullchain.pem" "$edge/$host/fullchain.pem" && cmp -s "$site" "$site.new"; then
    unlink "$site.new"
    exit
fi
for file in fullchain.pem privkey.pem; do
    if [[ -f "$edge/$host/$file" ]]; then cp "$edge/$host/$file" "$old/$file"; fi
    install -m 600 "$live/$file" "$edge/$host/$file.new"
done
restore() {
    cp "$old/proxy.conf" "$site"
    for file in fullchain.pem privkey.pem; do
        if [[ -f "$old/$file" ]]; then cp "$old/$file" "$edge/$host/$file"; fi
    done
    docker exec "$proxy" nginx -t && docker exec "$proxy" nginx -s reload
}
trap restore ERR
for file in fullchain.pem privkey.pem; do mv "$edge/$host/$file.new" "$edge/$host/$file"; done
mv "$site.new" "$site"
docker exec "$proxy" nginx -t
docker exec "$proxy" nginx -s reload
curl -fsS --resolve "$host:443:127.0.0.1" --max-time 10 --retry 4 --retry-all-errors "https://$host/api/health/"
trap - ERR
