from pathlib import Path
import sys

from PyInstaller.utils.hooks import collect_data_files

root = Path(SPECPATH).parent
icons = root / "packaging/icon"
icon = str(icons / ("tanta-burners.icns" if sys.platform == "darwin" else "tanta-burners.ico"))
gui = Analysis([str(root / "app.py")], pathex=[str(root)], datas=[
    (str(root / "assets/fonts"), "assets/fonts"),
    (str(icons / "tanta-burners-256.png"), "packaging/icon"),
    (str(root / "tests/fixtures/servo-16f877a.hex"), "tests/fixtures"),
])
cli = Analysis(
    [str(root / "k150_backend.py")],
    datas=collect_data_files("picpro"),
)
window = EXE(PYZ(gui.pure), gui.scripts, [], exclude_binaries=True,
             name="Tanta Burners", icon=icon, console=False, upx=False)
helper = EXE(PYZ(cli.pure), cli.scripts, [("u", None, "OPTION")],
             exclude_binaries=True, name="picpro-cli", console=True, upx=False)
folder = COLLECT(window, helper, gui.binaries, gui.datas, cli.binaries, cli.datas,
                 name="Tanta Burners", upx=False)
if sys.platform == "darwin":
    app = BUNDLE(folder, name="Tanta Burners.app", icon=icon,
                 bundle_identifier="edu.tanta.burners", version="1.1.0",
                 info_plist={"CFBundleName":"Tanta Burners", "CFBundleDisplayName":"Tanta Burners",
                             "LSBackgroundOnly": False, "NSHighResolutionCapable": True,
                             "NSRequiresAquaSystemAppearance": False})
