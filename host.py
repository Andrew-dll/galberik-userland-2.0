import argparse
import functools
import http.server
import ipaddress
import os
import posixpath
import re
import signal
import socket
import ssl
import subprocess
import sys
import time
import urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
CERT = os.path.join(ROOT, "certs", "localhost.pem")
DOCUMENT_ROOT = os.path.join(ROOT, "document")
DNS_SCRIPT = os.path.join(ROOT, "scripts", "fakedns.py")
BIND = "0.0.0.0"
HTTPS_PORT = 443
DNS_PORT = 53
DNS_START_WAIT = 1.0


class HostHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        print("[LOG] %s %s %s" % (self.command, self.path, code), flush=True)

    def log_error(self, fmt, *args):
        print("[LOG] " + (fmt % args), flush=True)

    def replace_locale(self):
        self.path = re.sub(r"^/document/(\w{2})/ps5", "/document/en/ps5", self.path)

    def resolve_target(self):
        raw = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if "\x00" in raw or "\\" in raw:
            return None
        if raw != "/document" and not raw.startswith("/document/"):
            return None
        normalized = posixpath.normpath(raw)
        if normalized != "/document" and not normalized.startswith("/document/"):
            return None
        relative = normalized[len("/document"):].strip("/")
        fs_path = os.path.join(DOCUMENT_ROOT, relative.replace("/", os.sep)) if relative else DOCUMENT_ROOT
        if os.path.isdir(fs_path):
            if not os.path.isfile(os.path.join(fs_path, "index.html")):
                return None
            return normalized.rstrip("/") + "/index.html"
        if not os.path.isfile(fs_path):
            return None
        return normalized

    def serve_document(self, head_only):
        self.replace_locale()
        target = self.resolve_target()
        if target is None:
            self.send_error(404)
            return
        self.path = target
        if head_only:
            super().do_HEAD()
        else:
            super().do_GET()

    def do_GET(self):
        self.serve_document(False)

    def do_HEAD(self):
        self.serve_document(True)

    def do_POST(self):
        self.send_error(404)


class HostServer(http.server.ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        print("[LOG] connection from %s failed: %s" % (client_address[0], sys.exc_info()[1]), flush=True)


def parse_port(text):
    try:
        port = int(text)
    except ValueError:
        raise argparse.ArgumentTypeError("invalid port: " + text)
    if port < 1 or port > 65535:
        raise argparse.ArgumentTypeError("port out of range: " + text)
    return port


def parse_ip(text):
    try:
        return str(ipaddress.IPv4Address(text))
    except ValueError:
        raise argparse.ArgumentTypeError("invalid IPv4 address: " + text)


def build_parser():
    parser = argparse.ArgumentParser(description="HTTPS host and fake DNS launcher for the PS5 User's Guide page")
    parser.add_argument("--port", type=parse_port, default=HTTPS_PORT)
    parser.add_argument("--dns-port", type=parse_port, default=DNS_PORT)
    parser.add_argument("--ip", type=parse_ip, default=None)
    parser.add_argument("--no-dns", action="store_true")
    return parser


def local_ip():
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(("1.1.1.1", 80))
        return probe.getsockname()[0]
    except OSError:
        return None
    finally:
        probe.close()


def require_cert():
    if os.path.isfile(CERT) and os.path.getsize(CERT) > 0:
        return True
    print("[LOG] missing certificate " + CERT + ", restore it from the repository", flush=True)
    return False


def start_dns(ip, port):
    command = [sys.executable, "-u", DNS_SCRIPT, "--port", str(port), "--bind", BIND, "--ip", ip]
    process = subprocess.Popen(command)
    deadline = time.monotonic() + DNS_START_WAIT
    while time.monotonic() < deadline:
        if process.poll() is not None:
            return None
        time.sleep(0.05)
    return process if process.poll() is None else None


def stop_dns(process):
    if process is None:
        return
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)
    print("[LOG] dns stopped", flush=True)


def create_server(port):
    handler = functools.partial(HostHandler, directory=ROOT)
    server = HostServer((BIND, port), handler)
    try:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(certfile=CERT)
        server.socket = context.wrap_socket(server.socket, server_side=True)
    except (OSError, ssl.SSLError):
        server.server_close()
        raise
    return server


def interrupt(signum, frame):
    raise KeyboardInterrupt


def main(argv=None):
    args = build_parser().parse_args(argv)
    ip = args.ip or local_ip()
    if not ip:
        print("[LOG] cannot detect the local IPv4 address, pass --ip", flush=True)
        return 1
    if not require_cert():
        return 1
    dns_process = None
    if not args.no_dns:
        dns_process = start_dns(ip, args.dns_port)
        if dns_process is None:
            print("[LOG] dns failed on port %d" % args.dns_port, flush=True)
            return 1
    try:
        server = create_server(args.port)
    except (OSError, ssl.SSLError) as error:
        print("[LOG] cannot start HTTPS host on %s:%d: %s" % (BIND, args.port, error), flush=True)
        stop_dns(dns_process)
        return 1
    print("[LOG] serving[%s]:%d" % (ip, args.port), flush=True)
    signal.signal(signal.SIGTERM, interrupt)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        stop_dns(dns_process)
    return 0


if __name__ == "__main__":
    sys.exit(main())
