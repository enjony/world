# Xiamen University Malaysia releases

The [walk](https://world-xmu-malaysia.leikunx.com/), [whitebox](https://world-xmu-malaysia.leikunx.com/sky-view) and [sandbox](https://world-xmu-malaysia.leikunx.com/sky-view?mode=sandbox) use three distinct HTML files in the same build. Nginx serves static files from the [inventory](../../nginx-routing/production.json) and passes only `/api/` to Bun on `127.0.0.1:3026`. Saves stay in the browser. Keep the site's certificate, hook, proof files and state directory separate from the other campuses.

## Prepare and deliver

Follow the [city release procedure](cities.md) on the workstation, including its target, load, cohost, transfer, verification and recovery checks. Set `CITY=world-xmu-malaysia` before resolving the active version. The dedicated hostname is `world-xmu-malaysia.leikunx.com`. A first install requires [DNS, webroot and TLS preparation](zhangzhou.md#prepare-a-first-installation) for that exact hostname and port 3026. Set `EXPECTED=none` only after checking the unit, release link, ports and host configuration. Keep the temporary HTTP challenge site until activation succeeds.

Run the root development build and the service browser tests with isolated data. On macOS run the iPhone simulator test on a disposable device. Use the city's shared package and delivery commands with only this service selected.

```sh
CITY=world-xmu-malaysia
export WORLD_XMU_MALAYSIA_DATA_DIRECTORY="$OUT/malaysia-data"
bun --no-env-file deployment/scripts/package-city.ts "$REVISION" "$OUT" "$CITY"
ARCHIVE="$OUT/$CITY-$REVISION.tar.gz"
(cd "$OUT" && shasum -a 256 -c "$CITY-$REVISION.tar.gz.sha256")
```

The packager verifies the full and compact resources against the build manifest. Only the client, API, release metadata and deployment controls go to the VM. Rehearse unpacking with `receive-city.py` locally, publish the reviewed revision and verify the live pins. Follow [Deliver one city](cities.md#deliver-one-city) with the same `CITY`, archive and private journal. The shared Azure sender takes `--service world-xmu-malaysia` for status, staging and activation. Check the active receipt and CPU through the activation window.

## Verify and recover

- Compare `/api/version` with the full Git commit. Check that `/api/health` identifies `world-xmu-malaysia` and campus 377510.
- Check the walk at `/`. The map is `/sky-view`. Its default and `?mode=whitebox` serve `whitebox.html`. Only `?mode=sandbox` serves `sandbox.html`. Verify redirects from `/campus`, `/campus.html` and `/sky-view/` with the query intact.
- Test switching views, corner controls, entering a walk, moving, saving and reloading in an isolated browser. Check cold and repeat visits, `?prefetch=0`, immutable assets, Brotli, gzip, WebP and a missing asset.
- After an interruption check the public version, deployment link, private stage and receipt. A failed first activation restores the HTTP challenge gate. A failed upgrade restores the earlier service and site. Confirm `ROLLBACK_OK` and the matching responses before any retry. For an authorized return to a compatible installed release follow [city recovery](cities.md#recovery) with the exact Malaysia service name and both full Git IDs.
