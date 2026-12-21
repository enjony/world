# World XMU host setup

The first service uses a dedicated Ubuntu 24.04 x86-64 host, Nginx, a certificate for `world-xmu.leikunx.com`, systemd and Bun 1.4.2. The runtime serves the client and the save API on loopback port 3022. The build also needs Git, npm registry access and enough memory for mesh compression. On a 1 GiB VM, provide temporary swap for the build or use a larger build host. Keep credentials out of the checkout.

1. Point the exact hostname at the VM's static IPv4 address. Preserve the zone's wildcard and other records. Public inbound TCP 80 and 443 suffice. Use the Azure control plane or a restricted management path for administration.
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

4. Follow the [release and recovery guide](../../nginx-routing/README.md). The activation script installs a scoped Nginx reload hook for certificate renewal. Keep ACME material in `/etc/letsencrypt` and saves in `/var/lib/world-xmu`. Neither belongs in a release archive.
