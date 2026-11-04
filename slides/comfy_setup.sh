#!/usr/bin/env bash
# Install ComfyUI + the SDXL model once per machine (about 10 GB, 15-25 min), or start it.
#   bash slides/comfy_setup.sh          install (skips what is already there)
#   bash slides/comfy_setup.sh --run    start the ComfyUI server in the background (CPU mode, port 8188)
# Sources: GitHub (ComfyUI), PyPI (torch etc.), Hugging Face (models). All already-approved hosts.
set -euo pipefail
DIR="${COMFY_DIR:-/home/user/comfyui}"

if [[ "${1:-}" == "--run" ]]; then
  cd "$DIR"
  nohup .venv/bin/python main.py --cpu --bf16-unet --bf16-vae --use-pytorch-cross-attention --listen 127.0.0.1 --port 8188 > "$DIR/server.log" 2>&1 &
  for i in $(seq 60); do curl -sf http://127.0.0.1:8188/system_stats >/dev/null && { echo "ComfyUI running (log: $DIR/server.log)"; exit 0; }; sleep 2; done
  echo "ComfyUI did not start, see $DIR/server.log"; exit 1
fi

[[ -d "$DIR/.git" ]] || git clone --depth 1 https://github.com/Comfy-Org/ComfyUI.git "$DIR"
cd "$DIR"
[[ -x .venv/bin/python ]] || python3.12 -m venv .venv
.venv/bin/pip install -q torch torchvision torchaudio
.venv/bin/pip install -q -r requirements.txt
mkdir -p models/checkpoints models/loras
HF=https://huggingface.co
[[ -s models/loras/lcm-lora-sdxl.safetensors ]] || curl -fL -o models/loras/lcm-lora-sdxl.safetensors \
  $HF/latent-consistency/lcm-lora-sdxl/resolve/main/pytorch_lora_weights.safetensors
[[ -s models/checkpoints/sd_xl_base_1.0.safetensors ]] || curl -fL -o models/checkpoints/sd_xl_base_1.0.safetensors \
  $HF/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors
echo "ComfyUI installed in $DIR. Start it with: bash slides/comfy_setup.sh --run"
