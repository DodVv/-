"""
掌中乾坤 · 局域网真机 HTTPS 静态服务（启用手机水平仪 DeviceOrientation & 摇一摇 DeviceMotion）
用法：python scripts/serve_mobile_https.py [端口，默认 4443]
"""
from __future__ import annotations

import functools
import http.server
import os
import shutil
import socket
import ssl
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CERT_DIR = ROOT / ".local-certs"
CERT_FILE = CERT_DIR / "mobile-dev.crt"
KEY_FILE = CERT_DIR / "mobile-dev.key"


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


def ensure_cert(lan_ip: str) -> None:
    if CERT_FILE.exists() and KEY_FILE.exists():
        return
    CERT_DIR.mkdir(parents=True, exist_ok=True)
    openssl = shutil.which("openssl")
    if openssl:
        subprocess.run(
            [
                openssl,
                "req",
                "-x509",
                "-newkey",
                "rsa:2048",
                "-sha256",
                "-days",
                "365",
                "-nodes",
                "-keyout",
                str(KEY_FILE),
                "-out",
                str(CERT_FILE),
                "-subj",
                f"/CN={lan_ip}",
                "-addext",
                f"subjectAltName=IP:{lan_ip},IP:127.0.0.1,DNS:localhost",
            ],
            check=True,
        )
        return

    # 无 openssl 时回退到 cryptography 库生成自签名证书
    try:
        import datetime
        import ipaddress
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        from cryptography.x509.oid import NameOID

        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        subject = issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, lan_ip)])
        now = datetime.datetime.now(datetime.timezone.utc)
        san = [
            x509.IPAddress(ipaddress.ip_address(lan_ip)),
            x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
            x509.DNSName("localhost"),
        ]
        cert = (
            x509.CertificateBuilder()
            .subject_name(subject)
            .issuer_name(issuer)
            .public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(minutes=5))
            .not_valid_after(now + datetime.timedelta(days=365))
            .add_extension(x509.SubjectAlternativeName(san), critical=False)
            .sign(key, hashes.SHA256())
        )
        KEY_FILE.write_bytes(
            key.private_bytes(
                serialization.Encoding.PEM,
                serialization.PrivateFormat.TraditionalOpenSSL,
                serialization.NoEncryption(),
            )
        )
        CERT_FILE.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
        return
    except Exception as exc:
        raise RuntimeError(
            "未检测到 openssl 且未安装 cryptography，请先安装 openssl 或执行 `pip install cryptography` 后重试。"
        ) from exc


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4443
    lan_ip = get_lan_ip()
    ensure_cert(lan_ip)

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("0.0.0.0", port), handler)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(certfile=str(CERT_FILE), keyfile=str(KEY_FILE))
    httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)

    print(f"[掌中乾坤 HTTPS] 手机真机访问：https://{lan_ip}:{port}/")
    print(f"[掌中乾坤 HTTPS] 本机调试访问：https://127.0.0.1:{port}/")
    print("首次打开自签名证书时，请在手机浏览器点「高级 -> 继续访问」，即可启用水平仪与摇一摇。")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止 HTTPS 服务。")


if __name__ == "__main__":
    main()
