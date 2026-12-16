# Auto Card Fuse

## Commands

Enter commands in the Toolbox chat channel (`/8`).

| Command | Action |
| --- | --- |
| `fuse 1` | Fuse common cards |
| `fuse 2` | Fuse uncommon cards |
| `fuse 3` | Fuse rare cards |
| `fuse` or `fuse ui` | Open the Card Fusion UI with buttons for all commands |
| `fuse collection` | Protect unfinished card types from fusion. Toggle on or off. Enabled by default. |
| `fuse register` | Register fragments up to 20 per card type |
| `fuse autoregister` | Toggle automatic fragment registration after fusion. Enabled by default. |
| `fuse stop` | Stop the active card operation (registration or fusion) |

## UI

Run `fuse` (or `fuse ui`) to open an in-game panel similar to the Proxy Menu. The panel shows the current state and collection check setting, and has clickable buttons for Common (`fuse 1`), Uncommon (`fuse 2`), Rare (`fuse 3`), Register fragments (`fuse register`), Stop (`fuse stop`), Collection check toggle (`fuse collection`), Auto register toggle (`fuse autoregister`) and Refresh.

## Automatic registration

When `fuse autoregister` is on (default), the mod automatically registers any card fragments that still need registering after a fusion operation finishes or is stopped. This is equivalent to running `fuse register` right after fusion, but does it internally without extra commands. The setting is saved in `settings.json` and can be toggled with `fuse autoregister` or from the UI.

The `fuse collection` toggle is also stored in `settings.json` (enabled by default), so the collection check state persists across characters and module reloads.

## How it works

Close the manual Random Fusion window before starting. The mod opens its own table on TERA Asura (protocol `376012`). It picks the largest eligible stacks of four distinct card types in your bag and pockets. You need four free inventory slots. Fusion skips card IDs `341034`, `340034`, `311068`, `310068`, `311027`, and `310027`.

When you enable `fuse collection`, the mod skips any card type you haven’t completed. That includes types you’ve never collected and types with fewer than 20 registered copies. Once a type reaches 20 registered copies, its spare fragments are eligible for fusion. Your collection data must load before fusion can start in this mode.

The check is **on by default**, so fusion only uses card types that have reached 20 registered copies. Run `fuse collection` to turn it off. The setting persists in `settings.json`.

The smallest stack sets the batch size. For stacks of 7, 5, 4, and 2, the mod runs up to two confirmed fusions before closing the table. Once the server confirms closure and inventory updates, the mod rescans and opens a fresh table if four eligible types remain. It stops on a manual stop, a server rejection, or an unconfirmed fusion.
