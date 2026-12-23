import argparse
import ipaddress
import socket
import socketserver
import struct
import sys

HOST_MATCH = "manuals.playstation"
BLOCK_MATCHES = ("playstation", "sonyentertainmentnetwork", "scea")
QTYPE_A = 1
QCLASS_IN = 1
FLAG_QR = 0x8000
FLAG_AA = 0x0400
FLAG_RD = 0x0100
FLAG_RA = 0x0080
RCODE_NXDOMAIN = 3
RESPONSE_FLAGS = FLAG_QR | FLAG_AA | FLAG_RD | FLAG_RA
NXDOMAIN_FLAGS = FLAG_QR | FLAG_RD | FLAG_RA | RCODE_NXDOMAIN
MAX_POINTER_JUMPS = 16


class DnsServer(socketserver.ThreadingUDPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, address, handler, answer, upstream, noforward):
        self.answer = answer
        self.upstream = upstream
        self.noforward = noforward
        super().__init__(address, handler)


class DnsHandler(socketserver.BaseRequestHandler):
    def handle(self):
        message, sock = self.request
        response = handle_query(message, self.server.answer, self.server.upstream, self.server.noforward)
        if response:
            sock.sendto(response, self.client_address)


def read_name(message, offset):
    labels = []
    end_offset = None
    jumps = 0
    position = offset
    total = len(message)
    while True:
        if position >= total:
            raise ValueError("truncated name")
        length = message[position]
        if length == 0:
            position += 1
            break
        if length & 0xC0 == 0xC0:
            if position + 1 >= total:
                raise ValueError("truncated pointer")
            pointer = ((length & 0x3F) << 8) | message[position + 1]
            if end_offset is None:
                end_offset = position + 2
            jumps += 1
            if jumps > MAX_POINTER_JUMPS:
                raise ValueError("compression loop")
            position = pointer
            continue
        if length & 0xC0:
            raise ValueError("unsupported label type")
        label = message[position + 1:position + 1 + length]
        if len(label) != length:
            raise ValueError("truncated label")
        labels.append(label.decode("ascii", "replace"))
        position += length + 1
    if end_offset is None:
        end_offset = position
    return ".".join(labels), end_offset


def parse_question(message):
    if len(message) < 12:
        raise ValueError("short header")
    identifier = message[0:2]
    flags = int.from_bytes(message[2:4], "big")
    qdcount = int.from_bytes(message[4:6], "big")
    name, offset = read_name(message, 12)
    if offset + 4 > len(message):
        raise ValueError("truncated question")
    qtype = int.from_bytes(message[offset:offset + 2], "big")
    qclass = int.from_bytes(message[offset + 2:offset + 4], "big")
    return identifier, flags, qdcount, name, qtype, qclass, offset + 4


def build_response(identifier, flags, counts, question, answer=b""):
    header = identifier + flags.to_bytes(2, "big")
    for count in counts:
        header += count.to_bytes(2, "big")
    return header + question + answer


def nxdomain(identifier, question):
    return build_response(identifier, NXDOMAIN_FLAGS, (1, 0, 0, 0), question)


def answer_a(identifier, question, ip):
    record = b"\xc0\x0c" + struct.pack(">HHIH", QTYPE_A, QCLASS_IN, 1, 4) + socket.inet_aton(ip)
    return build_response(identifier, RESPONSE_FLAGS, (1, 1, 0, 0), question, record)


def forward(message, upstream):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(3.0)
    try:
        sock.sendto(message, (upstream, 53))
        data, _ = sock.recvfrom(4096)
        return data
    except OSError as error:
        print(">> Error was handled by sending NONEFOUND", flush=True)
        print(error, flush=True)
        return None
    finally:
        sock.close()


def handle_query(message, ip, upstream, noforward):
    try:
        identifier, flags, qdcount, name, qtype, qclass, question_end = parse_question(message)
    except (ValueError, IndexError):
        return None
    if flags & FLAG_QR:
        return None
    if (flags >> 11) & 0x0F:
        return None
    if qdcount != 1 or qclass != QCLASS_IN:
        return None
    question = message[12:question_end]
    domain = name.rstrip(".").lower()
    if HOST_MATCH in domain:
        print(">> Matched Request to this computer - " + name, flush=True)
        return answer_a(identifier, question, ip)
    if any(token in domain for token in BLOCK_MATCHES):
        return nxdomain(identifier, question)
    if noforward:
        print(">> Don't Forward " + name, flush=True)
        return nxdomain(identifier, question)
    response = forward(message, upstream)
    if response is None:
        return nxdomain(identifier, question)
    print("Unmatched Request " + name, flush=True)
    return response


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
    parser = argparse.ArgumentParser(description="Authoritative fake DNS responder for the PS5 User's Guide host")
    parser.add_argument("--port", type=parse_port, default=53)
    parser.add_argument("--bind", default="0.0.0.0")
    parser.add_argument("--ip", type=parse_ip, default=None)
    parser.add_argument("--dns", default="8.8.8.8")
    parser.add_argument("--noforward", action="store_true")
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


def main(argv=None):
    args = build_parser().parse_args(argv)
    ip = args.ip or local_ip()
    if not ip:
        print("[DNS][ERR] cannot detect the local IPv4 address, pass --ip", flush=True)
        return 1
    try:
        upstream = str(ipaddress.IPv4Address(args.dns))
    except ValueError:
        print("[DNS][ERR] invalid upstream DNS address: " + args.dns, flush=True)
        return 1
    try:
        server = DnsServer((args.bind, args.port), DnsHandler, ip, upstream, args.noforward)
    except OSError as error:
        print(">> Could not start server -- is another program on udp:%d?" % args.port, flush=True)
        print(error, flush=True)
        return 1
    print(">> FakeDNS is listening on %s:%d" % (args.bind, args.port), flush=True)
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
