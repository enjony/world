# The workstation supplies precompressed files. Stock Nginx does not need
# a Brotli module, a JavaScript runtime or an on-request compressor here.
map $http_accept_encoding $malaysia_suffix {
    default "";
    "~*(^|,)\s*br\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .br;
    "~*(^|,)\s*gzip\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .gz;
}

# try_files sets $uri to the file actually selected, including fallback to
# identity when a sidecar does not exist. Keep the requested MIME type.
map $uri $malaysia_encoding {
    default "";
    ~\.br$ br;
    ~\.gz$ gzip;
}
map $uri $malaysia_vary {
    default "";
    ~^/assets/.+\.(js|css|glb|bin)(\.(br|gz))?$ Accept-Encoding;
}
map $uri $malaysia_disposition {
    default "";
    ~^/assets/.+\.(glb|bin)(\.(br|gz))?$ inline;
}
map $uri $malaysia_cache {
    default "no-cache";
    ~^/api/ "";
    "~^/assets/.+-[A-Za-z0-9_-]{8}\.(js|css|glb|webp|bin|png|woff2)(\.(br|gz))?$" "public, max-age=31536000, immutable";
}
limit_req_zone $binary_remote_addr zone=xmum_feedback:1m rate=6r/m;

map $arg_mode $malaysia_sky_page {
    default /whitebox.html;
    ~^sandbox$ /sandbox.html;
}

server {
    listen 80;
    listen [::]:80;
    server_name world-xmu-malaysia.leikunx.com;
    if ($host != world-xmu-malaysia.leikunx.com) { return 404; }
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 308 https://world-xmu-malaysia.leikunx.com$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name world-xmu-malaysia.leikunx.com;
    if ($host != world-xmu-malaysia.leikunx.com) { return 404; }

    ssl_certificate /etc/letsencrypt/live/world-xmu-malaysia.leikunx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/world-xmu-malaysia.leikunx.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:WorldTLS:10m;
    ssl_session_timeout 1d;

    root /srv/world/services/world-xmu-malaysia/dist/client;
    client_max_body_size 8k;
    gzip off;
    etag on;
    sendfile on;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header X-Content-Type-Options nosniff always;
    add_header Cache-Control $malaysia_cache;
    add_header Vary $malaysia_vary;
    add_header Content-Encoding $malaysia_encoding;
    add_header Content-Disposition $malaysia_disposition;

    # Only an explicit feedback submission can include reduced screenshots.
    location = /api/submit_issue {
        client_max_body_size 1m;
        limit_req zone=xmum_feedback burst=3 nodelay;
        limit_req_status 429;
        access_log off;
        proxy_pass http://127.0.0.1:3026;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header Cookie "";
        proxy_set_header Authorization "";
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:3026;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }

    location = / { try_files /index.html =404; }
    location = /index.html { return 308 /$is_args$args; }
    location = /sky-view { try_files $malaysia_sky_page =404; }
    location = /sky-view/ { return 308 /sky-view$is_args$args; }
    location = /campus.html { return 308 /sky-view$is_args$args; }
    location = /campus { return 308 /sky-view$is_args$args; }
    location ~ ^/(favicon\.svg|favicon\.ico|favicon-192\.png|apple-touch-icon\.png|robots\.txt|sitemap\.xml)$ {
        try_files $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.js$ {
        types { }
        default_type application/javascript;
        try_files $uri$malaysia_suffix $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.css$ {
        types { }
        default_type text/css;
        try_files $uri$malaysia_suffix $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.glb$ {
        types { }
        default_type model/gltf-binary;
        try_files $uri$malaysia_suffix $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.bin$ {
        types { }
        default_type application/octet-stream;
        try_files $uri$malaysia_suffix $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.(webp|png|svg|woff2)$ {
        try_files $uri =404;
    }
    location / { return 404; }
}
