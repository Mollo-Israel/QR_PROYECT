#!/bin/sh
# Solo para la prueba local. El volumen conserva el certificado entre reinicios.
set -eu
umask 077
cd /var/lib/qr-tls

names="DNS:localhost,IP:127.0.0.1,IP:::1"
if [ -n "${LAN_IP:-}" ]; then
    if [ "${LAN_IP##*[!0-9.]*}" != "$LAN_IP" ] || ! echo "$LAN_IP" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; then
        echo 'LAN_IP debe ser la IPv4 de la PC, sin protocolo ni puerto.' >&2
        exit 1
    fi
    names="$names,IP:$LAN_IP"
fi
if [ -n "${LAN_HOST:-}" ] && [ "${LAN_HOST##*[!a-zA-Z0-9-]*}" = "$LAN_HOST" ] && [ "${#LAN_HOST}" -le 63 ]; then
    names="$names,DNS:$LAN_HOST,DNS:$LAN_HOST.local"
fi

if [ -s server.key ] && [ -s qr-local.crt ] && [ -f names ] && [ "$(cat names)" = "$names" ] &&
    openssl x509 -in server.crt -checkend 86400 -noout >/dev/null 2>&1; then
    exit 0
fi

# La clave de la autoridad es temporal y se descarta tras firmar este servidor.
work=$(mktemp -d)
trap 'rm -f "$work/ca.key" "$work/server.csr" "$work/extensions"; rmdir "$work"' EXIT
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -noenc -sha256 \
    -subj '/CN=QR Project Local CA' -days 365 -keyout "$work/ca.key" -out qr-local.crt \
    -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' -addext 'keyUsage=critical,keyCertSign'
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -noenc \
    -subj '/CN=localhost' -keyout server.key -out "$work/server.csr"
cat > "$work/extensions" <<EOF
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature
extendedKeyUsage=serverAuth
subjectAltName=$names
EOF
openssl x509 -req -in "$work/server.csr" -CA qr-local.crt -CAkey "$work/ca.key" \
    -sha256 -days 180 -extfile "$work/extensions" -out server.crt
echo "$names" > names
openssl x509 -in qr-local.crt -noout -fingerprint -sha256
