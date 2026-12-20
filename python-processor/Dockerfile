FROM python:3.12-slim

# ── OS-level dependencies ─────────────────────────────────────────────────
# Tesseract OCR engine + English trained data
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        tesseract-ocr \
        tesseract-ocr-eng tesseract-ocr-hin tesseract-ocr-mar tesseract-ocr-guj \
        tesseract-ocr-spa tesseract-ocr-fra tesseract-ocr-deu libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# ── Python dependencies ──────────────────────────────────────────────────
WORKDIR /service

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ── Application code ─────────────────────────────────────────────────────
# PP-OCRv5 mobile ONNX models from RapidAI, pinned to verified artifacts.
ADD --checksum=sha256:4d97c44a20d30a81aad087d6a396b08f786c4635742afc391f6621f5c6ae78ae https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/det/ch_PP-OCRv5_det_mobile.onnx /service/models/det.onnx
ADD --checksum=sha256:5825fc7ebf84ae7a412be049820b4d86d77620f204a041697b0494669b1742c5 https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/rec/ch_PP-OCRv5_rec_mobile.onnx /service/models/ch.onnx
RUN chmod 644 /service/models/*.onnx
ENV OMP_THREAD_LIMIT=1 OPENBLAS_NUM_THREADS=1
COPY app/ app/

# ── Runtime ──────────────────────────────────────────────────────────────
RUN useradd --system --create-home processor
USER processor
EXPOSE 8000

# Default configuration (override via docker run -e or .env)
ENV MIN_NATIVE_TEXT_CHARS=50
ENV OCR_DPI=200
ENV MAX_UPLOAD_BYTES=52428800
ENV HOST=0.0.0.0
ENV PORT=8000

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
