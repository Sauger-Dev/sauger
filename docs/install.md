# Installing Sauger on a Samsung TV

Sauger is not in Samsung's app store.
You install it yourself by putting your TV in Developer Mode and sending it the `Sauger.wgt` package from [GitHub Releases](https://github.com/sauger-dev/sauger/releases/latest).
The easiest way to do that is [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung), a free tool that installs apps on Samsung TVs and signs them with a certificate made for your TV.

Sauger is not yet in the Apps2Samsung catalog.
Until it is listed, install the `.wgt` as a custom app as described below.
Once it is listed, you will be able to pick Sauger from Apps2Samsung's list instead, and the rest of this guide stays the same.

## What you need

- A Samsung TV running Tizen 5.0 or later. Sauger has been tested on a Tizen 5.0 TV (a 2019 Q60R). Newer TVs should work, and hardware reports help: see [Reporting bugs](reporting-bugs.md).
- A [Silo](https://siloserver.org) server your TV can reach.
- A computer on the same network as the TV, or an Android phone. Apps2Samsung runs on Windows, macOS, Linux and Android.
- A Samsung account if your TV runs Tizen 7 or later, because Apps2Samsung needs it to make the signing certificate.

## 1. Turn on Developer Mode on the TV

These steps come from the Apps2Samsung FAQ, which has the latest wording: [Apps2Samsung FAQ](https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ).

1. Press Home or Smart Hub and open the **Apps** screen.
2. Type **12345** with the remote's number pad. If the remote has no number pad, press the **123** button and type it on screen.
3. Turn **Developer Mode** on and enter your computer's local IP address. It usually looks like `192.168.x.x` or `10.0.x.x`. On Windows run `ipconfig` and read the IPv4 address. On macOS or Linux run `ifconfig` or `ip addr`.
4. Restart the TV from its power menu. If the connection still fails, unplug the TV for 10 to 15 seconds and plug it back in.

Some TVs store the address backwards, so `192.168.1.2` appears as `2.1.168.192`. If you see that, turn Developer Mode on again and type the address in reverse.

## 2. Download Sauger

Download `Sauger.wgt` from the [latest release](https://github.com/sauger-dev/sauger/releases/latest).
The direct link is `https://github.com/sauger-dev/sauger/releases/latest/download/Sauger.wgt`.
Each release also has a `Sauger.wgt.sha256` file if you want to check the download.

This package is signed with the Tizen SDK public certificate, which your TV will not accept on its own.
Apps2Samsung signs it again with a certificate made for your TV, so you do not need to do anything about that.

## 3. Install it with Apps2Samsung

1. Download Apps2Samsung from its [releases page](https://github.com/Apps2Samsung/Apps2Samsung/releases) and run it.
2. Select your TV. The tool scans the network, or you can type the TV's IP address.
3. Choose to install a **custom `.wgt`** and pick the `Sauger.wgt` you downloaded.
4. Install. The first time for a TV, Apps2Samsung creates a signing certificate and asks you to sign in with a Samsung account. It reuses that certificate afterwards.

When it finishes, Sauger appears in your TV's app list.

If Apps2Samsung stops with a GitHub 403 error, you have hit a rate limit. Wait 15 to 30 minutes, or add a GitHub token in its settings.

## 4. Sign in

Open Sauger and enter your Silo server address.
Approve the device code from another device, or sign in with a password, then choose a profile.

Sauger installs as its own app, separate from [Auger](https://github.com/Artic0din/Auger-Tizen), so you sign in again even if Auger is on the same TV.

## Updating and removing

To update, download the new `Sauger.wgt` and install it the same way over the old one.
To remove it, select Sauger in the TV's app list and delete it like any other app.

## Other ways to install

- **Tizen Studio.** If you already use Tizen Studio, sign your own build with your Samsung certificate and install it from Device Manager. See [Sideloading a build](releasing.md#sideloading-a-build).
- **Build from source.** See the [README](../README.md#build-from-source).

Apps2Samsung and a Tizen Studio build sign with different certificates, so switch between them as described in [Releasing](releasing.md#switching-between-apps2samsung-and-a-sideloaded-build).

## If something goes wrong

- The TV does not show up in Apps2Samsung: check that Developer Mode is on, the TV and computer are on the same network, and the IP address you entered on the TV is the computer's.
- The install fails with a certificate error: delete any copy of Sauger that was installed with a different certificate, such as a Tizen Studio build, and try again.
- Something in the app is wrong: open **Settings**, then **Diagnostics**, and send a report. See [Reporting bugs](reporting-bugs.md).

Apps2Samsung is a separate project by its own maintainers, released under the MIT License. Sauger is not affiliated with it.
