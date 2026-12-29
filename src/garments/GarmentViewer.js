import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Text, View } from 'react-native';
import { GLView } from 'expo-gl';
import { Button, Empty, c, s } from '../ui';
import { garmentMesh } from './mesh.mjs';

const vertexSource = `
attribute vec3 position;
attribute vec3 normal;
attribute vec3 color;
uniform vec2 rotation;
uniform float aspect;
varying vec3 shaded;
vec3 orient(vec3 p) {
  float a = rotation.x, b = rotation.y;
  vec3 yaw = vec3(p.x*cos(a)+p.z*sin(a), p.y, -p.x*sin(a)+p.z*cos(a));
  return vec3(yaw.x, yaw.y*cos(b)-yaw.z*sin(b), yaw.y*sin(b)+yaw.z*cos(b));
}
void main() {
  vec3 p = orient(position);
  vec3 n = normalize(orient(normal));
  vec3 key = normalize(vec3(-0.5, 0.7, 0.8));
  float diffuse = max(dot(n,key), 0.0);
  float rim = max(dot(n,normalize(vec3(0.8,0.2,-0.5))),0.0);
  shaded = color * (0.62 + diffuse * 0.40 + rim * 0.21) + vec3(0.026,0.040,0.066)*rim;
  gl_Position = vec4(p.x * 0.83 / max(aspect,1.0), p.y * 0.83 * min(aspect,1.0), -p.z * 0.45, 1.0);
}`;

const fragmentSource = `
precision mediump float;
varying vec3 shaded;
void main() { gl_FragColor = vec4(shaded,1.0); }
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    throw new Error('Rendu 3D indisponible.');
  }
  return shader;
}

function makeRenderer(gl, mesh) {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    throw new Error('Rendu 3D indisponible.');
  }
  gl.useProgram(program);
  const buffers = Object.entries({ position: mesh.positions, normal: mesh.normals, color: mesh.colors })
    .map(([attribute, values]) => {
      const buffer = gl.createBuffer();
      const index = gl.getAttribLocation(program, attribute);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, 3, gl.FLOAT, false, 0, 0);
      return buffer;
    });
  const rotation = gl.getUniformLocation(program, 'rotation');
  const aspect = gl.getUniformLocation(program, 'aspect');
  gl.enable(gl.DEPTH_TEST);
  return {
    draw({ yaw, pitch }) {
      const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
      if (!width || !height) return;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0.92, 0.95, 0.99, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(rotation, yaw, pitch);
      gl.uniform1f(aspect, width / height);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.positions.length / 3);
      gl.endFrameEXP?.();
    },
    dispose() {
      buffers.forEach(buffer => gl.deleteBuffer(buffer));
      gl.deleteProgram(program);
    },
  };
}

const front = { yaw: -0.4, pitch: 0.08 };

class SurfaceBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function GarmentViewer({ id, label }) {
  const renderer = useRef(null);
  const rotation = useRef(front);
  const start = useRef(front);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => renderer.current?.dispose(), []);
  const redraw = () => renderer.current?.draw(rotation.current);
  const rotate = (yaw, pitch = rotation.current.pitch) => {
    rotation.current = { yaw: yaw % (2 * Math.PI), pitch };
    redraw();
  };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 7 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: () => { start.current = rotation.current; },
    onPanResponderMove: (_event, gesture) => rotate(start.current.yaw + gesture.dx * 0.017,
      Math.max(-0.5, Math.min(0.5, start.current.pitch + gesture.dy * 0.012))),
  }), []);

  const fallback = <Empty title="Aperçu 3D indisponible" text="Le tarif et l’estimation restent accessibles." icon="cube-outline" />;
  if (failed) return fallback;
  return <SurfaceBoundary fallback={fallback}><View style={{ gap: 11 }}>
    <View {...pan.panHandlers} accessibilityLabel={'Modèle 3D ' + label}
      onLayout={redraw} style={{ height: 294, overflow: 'hidden', borderRadius: 18, backgroundColor: c.blueLight }}>
      <GLView style={{ flex: 1 }} {...(Platform.OS === 'web' ? { onContextLost: () => setFailed(true) } : {})} onContextCreate={gl => {
        try {
          renderer.current?.dispose();
          renderer.current = makeRenderer(gl, garmentMesh(id));
          redraw();
        } catch {
          setFailed(true);
        }
      }} />
    </View>
    <Text style={s.small}>Glissez le vêtement ou utilisez les boutons pour le tourner.</Text>
    <View style={[s.row, { flexWrap: 'wrap' }]}>
      <Button title="Vers la gauche" icon="rotate-left" secondary onPress={() => rotate(rotation.current.yaw - Math.PI / 4)} />
      <Button title="Vers la droite" icon="rotate-right" secondary onPress={() => rotate(rotation.current.yaw + Math.PI / 4)} />
      <Button title="Vue initiale" secondary onPress={() => rotate(front.yaw, front.pitch)} />
    </View>
  </View></SurfaceBoundary>;
}
