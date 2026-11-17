function grimeStreaks(x0, y0, x1, y1, n) {
  for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1 - 80), L = rr(20, 70); const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(70,55,35,.25)'); gr.addColorStop(1, 'rgba(70,55,35,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(2, 6), L); }
}
