# The workstation supplies precompressed files. Stock Nginx does not need
# a Brotli module, a JavaScript runtime or an on-request compressor here.
map $http_accept_encoding $xmu_suffix {
    default "";
    "~*(^|,)\s*br\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .br;
    "~*(^|,)\s*gzip\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .gz;
}

# try_files sets $uri to the file actually selected, including fallback to
# identity when a sidecar does not exist. Keep the requested MIME type.
map $uri $xmu_encoding {
    default "";
    ~\.br$ br;
    ~\.gz$ gzip;
}
map $uri $xmu_vary {
    default "";
    ~^/(index\.html|campus\.html|issues\.html|favicon\.svg)(\.(br|gz))?$ Accept-Encoding;
    ~^/assets/.+\.(js|css)(\.(br|gz))?$ Accept-Encoding;
}
map $uri $xmu_disposition {
    default "";
    ~^/assets/.+\.(bin|part)$ inline;
}
map $uri $xmu_cache {
    default "no-cache";
    ~^/(api|_telemetry)/ "";
    # The bus kit and other models are shipped as independently hashed pieces.
    "~^/assets/(campus-site|siming-gate|siming-detail|hero|egret|campus-overview|campus-white|watersports|transit|luxun|chen-jiageng|library-letters|jiannan-letters|haiyun-gables|jiannan-eaves|qunxian-carvings|songen-bays|furong-arcade)-[a-f0-9]{16}\.bin$" "public, max-age=31536000, immutable";
    "~^/assets/(materials/)?[A-Za-z0-9_-]+-[a-f0-9]{16}\.part$" "public, max-age=31536000, immutable";
    ~^/assets/.+-[A-Za-z0-9_-]+\.(js|css)(\.(br|gz))?$ "public, max-age=31536000, immutable";
}

# Empty limit keys skip all unrelated routes, including health and saves.
# Client addresses are used transiently by Nginx, never written to reports.
map "$request_method:$uri" $xmu_issue_writer {
    default "";
    "POST:/api/submit_issue" $binary_remote_addr;
}
map "$request_method:$uri" $xmu_issue_reader {
    default "";
    ~^(GET|HEAD):/api/issues(/[1-9][0-9]*(/images/[1-6](/thumb)?)?)?$ $binary_remote_addr;
}
limit_req_zone $xmu_issue_writer zone=xmu_issue_create:1m rate=6r/m;
limit_req_zone $xmu_issue_reader zone=xmu_issue_read:1m rate=8r/s;

# Relay just the three anonymous Analytics endpoints. Keep the game API,
# visitor cookies and URL parameters out of the cross-site request.
map "$request_method:$uri" $xmu_metrics_method {
    default 0;
    "GET:/_telemetry/client.js" 1;
    "GET:/_telemetry/config" 1;
    "POST:/_telemetry/v2/track" 1;
}
map "$request_method:$http_origin" $xmu_metrics_origin {
    default 0;
    ~^GET: 1;
    "POST:https://world-xmu.leikunx.com" 1;
}

server {
    listen 80;
    listen [::]:80;
    server_name world-xmu.leikunx.com;
    if ($host != world-xmu.leikunx.com) { return 404; }
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location = /a535fc15ff8fc233661c047ea66cac62.txt { root /var/www/world-xmu; }
    location / { return 308 https://world-xmu.leikunx.com$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name world-xmu.leikunx.com;
    if ($host != world-xmu.leikunx.com) { return 404; }

    ssl_certificate /etc/letsencrypt/live/world-xmu.leikunx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/world-xmu.leikunx.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:WorldTLS:10m;
    ssl_session_timeout 1d;

    root /srv/world/services/world-xmu/dist/client;
    client_max_body_size 8k;
    gzip off;
    etag on;
    sendfile on;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header X-Content-Type-Options nosniff always;
    add_header Cache-Control $xmu_cache;
    add_header Vary $xmu_vary;
    add_header Content-Encoding $xmu_encoding;
    add_header Content-Disposition $xmu_disposition;
    error_page 404 /404.html;

    location = /a535fc15ff8fc233661c047ea66cac62.txt { root /var/www/world-xmu; }
    location = /api/submit_issue {
        client_max_body_size 5m;
        proxy_pass http://127.0.0.1:3022;
        limit_req zone=xmu_issue_create burst=3 nodelay;
        limit_req_status 429;
        access_log off;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header Cookie "";
        proxy_set_header Authorization "";
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }
    location ^~ /api/issues {
        proxy_pass http://127.0.0.1:3022;
        limit_req zone=xmu_issue_read burst=24 nodelay;
        limit_req_status 429;
        access_log off;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header Cookie "";
        proxy_set_header Authorization "";
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:3022;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }

    location = / {
        types { }
        default_type text/html;
        try_files /index.html$xmu_suffix /index.html =404;
    }
    # Keep legacy campus links and their query parameters working.
    location = /index.html { return 308 /$is_args$args; }
    location = /campus.html { return 308 /campus$is_args$args; }
    location = /sky-view {
        types { }
        default_type text/html;
        try_files /campus.html$xmu_suffix /campus.html =404;
    }
    location = /campus {
        types { }
        default_type text/html;
        try_files /campus.html$xmu_suffix /campus.html =404;
    }
    location = /404.html { try_files $uri =404; }
    location ~ ^/_telemetry/(client\.js|config|v2/track)$ {
        if ($xmu_metrics_method = 0) { return 405; }
        if ($xmu_metrics_origin = 0) { return 403; }
        if ($args != "") { return 400; }
        client_max_body_size 2k;
        client_body_buffer_size 2k;
        proxy_pass_request_headers off;
        proxy_set_header Host analytics.leikunx.com;
        proxy_set_header Origin $http_origin;
        proxy_set_header Content-Type application/json;
        proxy_hide_header Set-Cookie;
        proxy_ssl_server_name on;
        proxy_ssl_verify on;
        proxy_ssl_verify_depth 3;
        proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
        proxy_connect_timeout 5s;
        proxy_read_timeout 10s;
        proxy_send_timeout 10s;
        proxy_buffering off;
        proxy_next_upstream off;
        proxy_pass https://analytics.leikunx.com;
        access_log off;
    }
    location = /favicon.svg {
        types { }
        default_type image/svg+xml;
        try_files $uri$xmu_suffix $uri =404;
    }
    location ~ ^/(favicon\.ico|favicon-192\.png|apple-touch-icon\.png|robots\.txt|sitemap\.xml)$ {
        try_files $uri =404;
    }
    # An already open page can request a lazy chunk after a release.
    # Only hashed scripts and styles may fall back by their exact names.
    location ~ "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.js$" {
        types { }
        default_type application/javascript;
        try_files $uri$xmu_suffix $uri @prior_js;
    }
    location ~ "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.css$" {
        types { }
        default_type text/css;
        try_files $uri$xmu_suffix $uri @prior_css;
    }
    location @prior_js {
        root /srv/world/services/world-xmu-previous/dist/client;
        types { }
        default_type application/javascript;
        try_files $uri$xmu_suffix $uri =404;
    }
    location @prior_css {
        root /srv/world/services/world-xmu-previous/dist/client;
        types { }
        default_type text/css;
        try_files $uri$xmu_suffix $uri =404;
    }
    # Each model or image piece is already compressed and content-addressed.
    location ~ ^/assets/(materials/)?[\w-]+\.(bin|part)$ {
        types { }
        default_type application/octet-stream;
        try_files $uri =404;
    }
    location = /assets/osm-siming.json {
        types { }
        default_type application/json;
        gzip_static always;
        gzip_vary on;
        gunzip on;
    }
    location ~ ^/assets/(materials/)?[\w.-]+\.(webp|json|ttf|txt)$ {
        try_files $uri =404;
    }
    location / { return 404; }
}

# Same static release and API process. The board is read-only and cannot
# reach the game save API. Keep search strings out of access logs.
server {
    listen 80;
    listen [::]:80;
    server_name world-issues.leikunx.com;
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 308 https://world-issues.leikunx.com$request_uri; }
}
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name world-issues.leikunx.com;
    if ($host != world-issues.leikunx.com) { return 404; }
    ssl_certificate /etc/letsencrypt/live/world-issues.leikunx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/world-issues.leikunx.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:WorldTLS:10m;
    ssl_session_timeout 1d;

    root /srv/world/services/world-xmu/dist/client;
    client_max_body_size 8k;
    gzip off;
    sendfile on;
    etag on;
    add_header Content-Security-Policy "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
    add_header Referrer-Policy no-referrer always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header X-Robots-Tag "noindex, nofollow" always;
    add_header Cache-Control $xmu_cache;
    add_header Vary $xmu_vary;
    add_header Content-Encoding $xmu_encoding;

    location = / {
        types { }
        default_type text/html;
        try_files /issues.html$xmu_suffix /issues.html =404;
    }
    location = /issues.html { return 308 /$is_args$args; }
    location ~ ^/api/issues(/[1-9][0-9]*(/images/[1-6](/thumb)?)?)?$ {
        if ($request_method !~ ^(GET|HEAD)$) { return 405; }
        limit_req zone=xmu_issue_read burst=24 nodelay;
        limit_req_status 429;
        access_log off;
        proxy_pass http://127.0.0.1:3022;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header Cookie "";
        proxy_set_header Authorization "";
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }
    location ~ ^/(favicon\.ico|favicon-192\.png|apple-touch-icon\.png)$ {
        try_files $uri =404;
    }
    # An already open page can request a lazy chunk after a release.
    # Only hashed scripts and styles may fall back by their exact names.
    location ~ "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.js$" {
        types { }
        default_type application/javascript;
        try_files $uri$xmu_suffix $uri @prior_js;
    }
    location ~ "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.css$" {
        types { }
        default_type text/css;
        try_files $uri$xmu_suffix $uri @prior_css;
    }
    location @prior_js {
        root /srv/world/services/world-xmu-previous/dist/client;
        types { }
        default_type application/javascript;
        try_files $uri$xmu_suffix $uri =404;
    }
    location @prior_css {
        root /srv/world/services/world-xmu-previous/dist/client;
        types { }
        default_type text/css;
        try_files $uri$xmu_suffix $uri =404;
    }
    location / { return 404; }
}
