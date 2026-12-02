#!/usr/bin/env python3
"""Detecta el idioma de un audio restringido a un set de candidatos.

Uso: detect_lang.py <model> <audio_path> <candidatos_csv>
Imprime por stdout el código de idioma elegido (ej: "es" o "en").
Solo evalúa los candidatos recibidos — descarta el resto de idiomas.
Requiere el paquete openai-whisper instalado en el mismo python.
"""

import sys

import whisper


def main():
    if len(sys.argv) != 4:
        sys.stderr.write(
            "uso: detect_lang.py <model> <audio_path> <candidatos_csv>\n"
        )
        sys.exit(1)

    model_name = sys.argv[1]
    audio_path = sys.argv[2]
    candidates = [c.strip() for c in sys.argv[3].split(",") if c.strip()]

    if not candidates:
        sys.stderr.write("no se recibieron idiomas candidatos\n")
        sys.exit(1)

    model = whisper.load_model(model_name)
    audio = whisper.pad_or_trim(whisper.load_audio(audio_path))
    mel = whisper.log_mel_spectrogram(audio, n_mels=model.dims.n_mels).to(
        model.device
    )
    # detect_language devuelve dict lang->prob para un solo mel; el stub lo
    # tipa como list, de ahí el ignore en el acceso .get.
    _, probs = model.detect_language(mel)

    best = max(candidates, key=lambda lang: probs.get(lang, 0.0))  # type: ignore[union-attr]
    print(best)


if __name__ == "__main__":
    main()
