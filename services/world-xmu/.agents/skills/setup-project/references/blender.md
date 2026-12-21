# Blender on Windows and macOS

Use **Blender 4.5.18 LTS**, the version recorded in [the model manifest](../../../../models/manifest.json). Keep any other versions installed. The project uses the `BLENDER` environment variable to locate the executable. The commands below set it only for the current terminal. Run the checks from the **world repository root**.

## Windows

1. Check **Settings → System → About → System type**. Download the [x64 installer](https://download.blender.org/release/Blender4.5/blender-4.5.18-windows-x64.msi) for Intel or AMD, or the [ARM64 installer](https://download.blender.org/release/Blender4.5/blender-4.5.18-windows-arm64.msi) for Windows on Arm. Without administrator access, use the matching [x64 ZIP](https://download.blender.org/release/Blender4.5/blender-4.5.18-windows-x64.zip) or [ARM64 ZIP](https://download.blender.org/release/Blender4.5/blender-4.5.18-windows-arm64.zip).
2. Check the download with `Get-FileHash "$HOME\Downloads\blender-4.5.18-windows-x64.msi" -Algorithm SHA256`, substituting the actual filename. Match it to the [official checksums](https://download.blender.org/release/Blender4.5/blender-4.5.18.sha256) before opening it.
3. Run the MSI and use its installation directory, or extract the whole ZIP to a new folder and locate `blender.exe` inside. Keep the files next to it. In PowerShell, replace the first line if your location differs.

```powershell
$env:BLENDER = Join-Path $env:ProgramFiles 'Blender Foundation\Blender 4.5\blender.exe'
if (-not (Test-Path -LiteralPath $env:BLENDER -PathType Leaf)) { throw "Set BLENDER to the full path to blender.exe" }
& $env:BLENDER --version
if ($LASTEXITCODE -ne 0) { throw "Blender failed to start" }
$service = 'services/world-xmu'
& $env:BLENDER --background --factory-startup --disable-autoexec "$service/models/siming.blend" --python-exit-code 1 --python "$service/.agents/skills/city-sandbox-astra/scripts/scene_audit.py"
if ($LASTEXITCODE -ne 0) { throw "Campus scene check failed" }
```

Use the PowerShell call operator `&` for paths containing spaces. For a portable install, the first line can instead be `$env:BLENDER = 'D:\Tools\Blender 4.5.18\blender.exe'` with the actual extracted path. See the [Windows installation manual](https://docs.blender.org/manual/en/4.5/getting_started/installing/windows.html).

## macOS

1. Check **Apple menu → About This Mac**. Download the [Apple silicon DMG](https://download.blender.org/release/Blender4.5/blender-4.5.18-macos-arm64.dmg) for an Apple M-series chip or the [Intel DMG](https://download.blender.org/release/Blender4.5/blender-4.5.18-macos-x64.dmg) for an Intel processor.
2. Run `shasum -a 256 "$HOME/Downloads/blender-4.5.18-macos-arm64.dmg"` with the actual filename. Match the result to the [official checksums](https://download.blender.org/release/Blender4.5/blender-4.5.18.sha256).
3. Open the DMG and drag Blender to Applications. To keep versions side by side, copy the app to your user's Applications folder as `Blender-4.5.18.app`. Launch the installed app once from Finder and complete the normal macOS confirmation. Eject the disk image.
4. In Terminal, use the executable inside the installed app. For a renamed bundle, set `BLENDER` to its actual path, for example `export BLENDER="$HOME/Applications/Blender-4.5.18.app/Contents/MacOS/Blender"`.

```sh
export BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
"$BLENDER" --version
service=services/world-xmu
"$BLENDER" --background --factory-startup --disable-autoexec "$service/models/siming.blend" \
  --python-exit-code 1 --python "$service/.agents/skills/city-sandbox-astra/scripts/scene_audit.py"
```

See the [macOS installation manual](https://docs.blender.org/manual/en/4.5/getting_started/installing/macos.html).

## Check the result

Confirm the version reads `Blender 4.5.18 LTS`. The read-only audit uses Blender's bundled Python. Expect a zero exit code and a line starting with `SCENE_CHECK siming.blend` and ending in `missing 0`. If it fails, check the working directory, executable path and checkout contents. A sparse checkout needs the model and audit script. Do not regenerate assets to diagnose setup.

Open `services/world-xmu/models/siming.blend` for architecture or `services/world-xmu/models/xmu-sandbox.blend` for the full campus. Use **File → Save As** to experiment in a separate copy. Review the [model workflow](../../../../models/README.md) and [sandbox guide](../../../../models/SANDBOX.md) before exporting. Their model commands run from `services/world-xmu`. A full rebuild overwrites tracked models and requires additional tools.

## Optional setup for rebuilding the sandbox

The assembly step runs a separate Python process for paving. Keep the Blender variable set. Use Python 3.13 with Bun installed and create an isolated environment in the service directory. If a working project environment already exists, point `XMU_PYTHON` at its Python executable and verify the imports. These commands prepare the tools without running a rebuild.

**PowerShell** from the repository root

```powershell
Set-Location services/world-xmu
py -3.13 -m venv .venv-models
$env:XMU_PYTHON = (Resolve-Path .venv-models/Scripts/python.exe).Path
& $env:XMU_PYTHON -m pip install -r .agents/requirements.txt
& $env:XMU_PYTHON -c "import PIL, numpy, shapely"
```

**macOS Terminal** from the repository root

```sh
cd services/world-xmu
python3.13 -m venv .venv-models
export XMU_PYTHON="$PWD/.venv-models/bin/python"
"$XMU_PYTHON" -m pip install -r .agents/requirements.txt
"$XMU_PYTHON" -c "import PIL, numpy, shapely"
```

Both examples leave you in `services/world-xmu`. Run `cd ../..` to return to the repository root.
