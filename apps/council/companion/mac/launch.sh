# RunAWay · Download only this reviewed connector, verify it and run until disconnected.
set -eu
umask 077
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
expected=CONNECTOR_SHA256
dir=$(/usr/bin/mktemp -d)
trap '/bin/rm -f "$dir/connector.pyz"; /bin/rmdir "$dir"' EXIT
cd "$dir"
if ! /usr/bin/curl -q --proto '=https' --fail --silent --show-error --max-time 30 --max-filesize 262144 \
    "https://zichengxu.com/runaway-debate.pyz?v=$expected" --output connector.pyz; then
    echo "下载失败，请检查网络后重试。" >&2
    exit 1
fi
if ! printf '%s  connector.pyz\n' "$expected" | /usr/bin/shasum -a 256 -c - >/dev/null; then
    echo "助手版本不匹配，已停止。请从官网重新下载快捷指令。" >&2
    exit 1
fi
python3 -I connector.pyz --shortcut
