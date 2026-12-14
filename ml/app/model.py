"""ResNet classifier 'suspicious / normal' and Grad-CAM. Requires torch."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn
from torchvision import models

IMAGENET_MEAN, IMAGENET_STD = 0.449, 0.226  # grayscale equivalent


def build_model(arch: str = "resnet50", pretrained: bool = False) -> nn.Module:
    """ResNet with a single logit. pretrained=True downloads ImageNet weights (~100 MB)."""
    ctor = {"resnet18": models.resnet18, "resnet50": models.resnet50}[arch]
    weights = "DEFAULT" if pretrained else None
    net = ctor(weights=weights)
    net.fc = nn.Linear(net.fc.in_features, 1)
    return net


def to_tensor(img: np.ndarray) -> torch.Tensor:
    """(H, W) in [0,1] -> (1, 3, H, W) normalized."""
    t = torch.from_numpy(img).float()[None, None]
    t = (t - IMAGENET_MEAN) / IMAGENET_STD
    return t.repeat(1, 3, 1, 1)


class GradCAM:
    def __init__(self, model: nn.Module, layer: nn.Module):
        self.model = model
        self.activations: torch.Tensor | None = None
        self.gradients: torch.Tensor | None = None
        layer.register_forward_hook(self._save_activation)
        layer.register_full_backward_hook(self._save_gradient)

    def _save_activation(self, _module, _inp, out):
        self.activations = out.detach()

    def _save_gradient(self, _module, _grad_in, grad_out):
        self.gradients = grad_out[0].detach()

    def __call__(self, x: torch.Tensor) -> tuple[float, np.ndarray]:
        """Returns (probability of 'suspicious', heatmap in [0,1] at input resolution)."""
        self.model.zero_grad(set_to_none=True)
        x = x.clone().requires_grad_(True)
        logit = self.model(x)[0, 0]
        logit.backward()
        weights = self.gradients.mean(dim=(2, 3), keepdim=True)
        cam = F.relu((weights * self.activations).sum(dim=1, keepdim=True))
        cam = F.interpolate(cam, size=x.shape[-2:], mode="bilinear", align_corners=False)[0, 0]
        cam = cam - cam.min()
        if cam.max() > 0:
            cam = cam / cam.max()
        return float(torch.sigmoid(logit).item()), cam.cpu().numpy()


class TorchPredictor:
    def __init__(self, checkpoint: Path, device: str = "cpu"):
        state = torch.load(checkpoint, map_location=device, weights_only=False)
        self.arch = state.get("arch", "resnet50")
        self.threshold = float(state.get("threshold", 0.5))
        self.version = state.get("version", checkpoint.stem)
        self.image_size = int(state.get("image_size", 512))
        self.model = build_model(self.arch)
        self.model.load_state_dict(state["model"])
        self.model.eval().to(device)
        self.device = device
        self.cam = GradCAM(self.model, self.model.layer4)

    def predict(self, img: np.ndarray) -> tuple[float, np.ndarray]:
        return self.cam(to_tensor(img).to(self.device))
