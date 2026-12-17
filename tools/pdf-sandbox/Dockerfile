# QA-only; never deployed by any workflow. Base tag must be digest-pinned and scanned before staging.
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pil poppler-utils qpdf && rm -rf /var/lib/apt/lists/*
COPY worker.py /opt/limba/worker.py
USER 65532:65532
ENV HOME=/tmp PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
ENTRYPOINT ["/usr/bin/python3","-I","/opt/limba/worker.py"]
