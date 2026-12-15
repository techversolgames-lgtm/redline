import urllib.request

url = "https://www.redlinegoods.com/getDataTop.php?level=make_top&key_top=BMW"
request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
with urllib.request.urlopen(request, timeout=30) as response:
    text = response.read().decode("utf-8", "replace")
print("bmw bytes", len(text), flush=True)
print(text.splitlines()[0], flush=True)
