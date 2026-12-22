# World XMU host setup

The first service uses a dedicated Ubuntu 24.04 x86-64 host, Nginx, separate certificates for `world-xmu.leikunx.com` and `world-issues.leikunx.com`, systemd and Bun 1.4.2. Nginx serves static pages and assets. Bun runs only the API on loopback port 3022. The release receiver uses Python 3.12, coreutils, flock, curl and OpenSSL. Build and package on a workstation. Keep Git, dependencies, source checkouts, compression and build jobs off the VM. Allow outbound HTTPS to analytics.leikunx.com for the anonymous page view relay.

1. Point both exact hostnames at the VM's static IPv4 address. Preserve the zone's wildcard and other records. Public inbound TCP 80 and 443 suffice. Use the Azure control plane or a restricted management path for administration.
2. Use a dedicated host without conflicting virtual hosts. Review [the setup script](../scripts/bootstrap-host.sh). It installs Nginx and Certbot, downloads the pinned Bun binary, verifies its checksum and replaces the default site link with an HTTP challenge route. From the root of a trusted checkout run the following.

   ```sh
   sudo bash deployment/scripts/bootstrap-host.sh nginx-routing/acme-bootstrap.conf.in
   ```

3. Check that an HTTP challenge file in `/var/www/acme/.well-known/acme-challenge/` is reachable from the internet. Register or reuse your ACME account and issue a webroot certificate.

   ```sh
   sudo certbot certonly --webroot -w /var/www/acme \
     --cert-name world-xmu.leikunx.com -d world-xmu.leikunx.com
   sudo systemctl status certbot.timer
   ```

   Before enabling the board on a new host, add an HTTP-only server with `server_name world-issues.leikunx.com` and the same ACME challenge location. Check and reload Nginx. Verify the exact hostname resolves to the VM and check the challenge location. Request its certificate, then remove the temporary server as the tracked site takes over.

   ```sh
   sudo certbot certonly --webroot -w /var/www/acme \
     --cert-name world-issues.leikunx.com -d world-issues.leikunx.com
   ```

4. Keep the existing domain verification file in `/var/www/world-xmu/` for both HTTP and HTTPS. The upgrade script expects the existing application, an active release link and matching configuration. For a replacement machine restore a known good release, its controls, the domain proof and the SQLite backup before switching versions.

5. Follow the [release and recovery guide](../../nginx-routing/README.md). The activation script installs a scoped Nginx reload hook for certificate renewal. Keep ACME material in `/etc/letsencrypt` and saves in `/var/lib/world-xmu`. Neither belongs in a release archive.
