# Suara Neko: Piper dengan suara Bahasa Indonesia id_ID-news_tts-medium (CPU, tanpa API key).
FROM python:3.12-slim

RUN pip install --no-cache-dir "piper-tts[http]==1.9.0"

ADD https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx /voices/
ADD https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx.json /voices/

EXPOSE 5000
CMD ["python", "-m", "piper_tts.http_server", "-m", "/voices/id_ID-news_tts-medium.onnx", "--host", "0.0.0.0", "--port", "5000"]
