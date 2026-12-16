import React, { useEffect, useRef } from 'react';

export default function LiveCameraCanvas({ camera, isAlertMode }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let frame = 0;

    // Har camera ke liye unique simulated objects (Vehicles & Persons)
    const entities = [
      {
        id: 'TRK-104',
        label: 'SUV • MP09-CA-4821',
        type: 'vehicle',
        x: 40,
        y: 95,
        w: 78,
        h: 44,
        vx: 0.75,
        vy: 0.12,
        conf: 0.94,
      },
      {
        id: 'TRK-209',
        label: isAlertMode ? 'SUSPECT • RED JACKET' : 'PERSON • ID-209',
        type: isAlertMode ? 'suspect' : 'person',
        x: 190,
        y: 110,
        w: 28,
        h: 54,
        vx: -0.45,
        vy: 0.08,
        conf: 0.91,
      },
      {
        id: 'TRK-312',
        label: 'SEDAN • 92%',
        type: 'vehicle',
        x: 120,
        y: 65,
        w: 64,
        h: 36,
        vx: 0.55,
        vy: -0.06,
        conf: 0.89,
      },
    ];

    const render = () => {
      frame++;
      const width = canvas.width;
      const height = canvas.height;

      // Dark surveillance road/junction background
      ctx.fillStyle = '#070d19';
      ctx.fillRect(0, 0, width, height);

      // Perspective road lanes & junction grid lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i < width; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
      }
      for (let j = 0; j < height; j += 28) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(width, j);
        ctx.stroke();
      }

      // Simulated road asphalt strip
      ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
      ctx.fillRect(0, height * 0.35, width, height * 0.45);

      // Dashed lane divider
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.57);
      ctx.lineTo(width, height * 0.57);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw & move YOLO + ByteTrack bounding boxes
      entities.forEach((obj) => {
        obj.x += obj.vx;
        obj.y += obj.vy;

        if (obj.x > width - obj.w - 8 || obj.x < 8) obj.vx *= -1;
        if (obj.y > height - obj.h - 8 || obj.y < 26) obj.vy *= -1;

        const isSuspect = obj.type === 'suspect' || (isAlertMode && obj.id === 'TRK-209');
        const boxColor = isSuspect ? '#ef4444' : obj.type === 'vehicle' ? '#38bdf8' : '#22c55e';

        // Bounding Box
        ctx.strokeStyle = boxColor;
        ctx.lineWidth = isSuspect ? 2.2 : 1.6;
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);

        // Corner brackets for tactical AI look
        ctx.fillStyle = isSuspect ? 'rgba(239, 68, 68, 0.16)' : 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);

        // Label badge above box
        const tagText = `${obj.id} | ${isSuspect ? 'ALERT 96%' : obj.label}`;
        ctx.font = 'bold 9px monospace';
        const textWidth = ctx.measureText(tagText).width;
        ctx.fillStyle = boxColor;
        ctx.fillRect(obj.x, obj.y - 13, textWidth + 6, 13);

        ctx.fillStyle = '#020617';
        ctx.fillText(tagText, obj.x + 3, obj.y - 3);
      });

      // Subtle scanline effect
      const scanY = (frame * 1.5) % height;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
      ctx.fillRect(0, scanY, width, 3);

      // Top-left live telemetry HUD
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillRect(6, 6, 155, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(`DAMO-YOLO + BYTETRACK • 30FPS`, 10, 17);

      animationFrameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [camera, isAlertMode]);

  return (
    <canvas
      ref={canvasRef}
      width={340}
      height={185}
      className="w-full h-full object-cover block"
    />
  );
}