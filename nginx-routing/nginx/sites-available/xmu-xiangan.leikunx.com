server {
    listen 80;
    listen [::]:80;
    server_name xmu-xiangan.leikunx.com;
    if ($host != xmu-xiangan.leikunx.com) { return 404; }
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 308 https://xmu-xiangan.leikunx.com$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name xmu-xiangan.leikunx.com;
    if ($host != xmu-xiangan.leikunx.com) { return 404; }

    ssl_certificate /etc/letsencrypt/live/xmu-xiangan.leikunx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/xmu-xiangan.leikunx.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:WorldTLS:10m;
    ssl_session_timeout 1d;

    client_max_body_size 8k;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options SAMEORIGIN always;
    root /srv/world/services/xmu-xiangan/dist/client;
    location = / { try_files /index.html =404; }
    location = /campus { try_files /index.html =404; }
    location = /campus.html { try_files /index.html =404; }
    location / { try_files $uri =404; }
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:3023;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
    }
}
