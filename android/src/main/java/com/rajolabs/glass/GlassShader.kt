/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

/**
 * Glass surface shader (AGSL, Android 13+).
 *
 * The surface is a signed distance field: up to [MAX_SHAPES] rounded
 * rectangles joined with a smooth union, so shapes that come close melt
 * into one body instead of overlapping.
 *
 * Light through the surface is bent by the slope of a thick lens: flat in
 * the middle, steep at the rim. The bend follows the field's normal, so a
 * merged body refracts as one piece. Red, green and blue bend by slightly
 * different amounts (dispersion), which gives the thin colour fringe real
 * glass shows at its edge.
 */
internal const val MAX_SHAPES = 8

/** The shapes as one signed distance, shared by the glass and its shadow. */
private const val FIELD = """
float roundedBox(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smoothUnion(float a, float b, float k) {
  if (k <= 0.0) { return min(a, b); }
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float field(float2 p) {
  float d = 1e5;
  for (int i = 0; i < $MAX_SHAPES; i++) {
    if (float(i) >= count) { break; }
    float4 s = shapes[i];
    float r = min(radii[i], min(s.z, s.w));
    d = smoothUnion(d, roundedBox(p - s.xy, s.zw, r), blend);
  }
  return d;
}
"""

/**
 * The soft shadow under the body, a little lower than it, so the glass sits
 * above the page instead of being cut into it. Drawn apart from the glass:
 * it reaches far past the body, and the glass itself need not.
 */
internal val SHADOW_SHADER = """
uniform float4 shapes[$MAX_SHAPES];
uniform float radii[$MAX_SHAPES];
uniform float count;
uniform float blend;
uniform float3 shadow;                // y offset, softness, strength
$FIELD
half4 main(float2 p) {
  float d = field(p);
  if (d <= 0.5) { return half4(0.0); }
  float ds = max(field(p - float2(0.0, shadow.x)), 0.0);
  // Gaussian falloff, faded in across the silhouette so there is no step
  // where the glass ends and the shadow begins.
  float sw = max(shadow.y, 1.0);
  float sa = shadow.z * 0.55 * exp(-(ds * ds) / (2.0 * sw * sw)) * smoothstep(0.5, 1.5, d);
  return half4(0.0, 0.0, 0.0, half(sa));
}
"""

internal val GLASS_SHADER = """
uniform shader content;

uniform float4 shapes[$MAX_SHAPES];   // center.x, center.y, half width, half height
uniform float radii[$MAX_SHAPES];
uniform float count;
uniform float blend;                  // smooth union distance
uniform float bend;                   // max refraction offset, px
uniform float rim;                    // width of the curved edge, px
uniform float unit;                   // one dp in px
uniform float depth;                  // inner shade strength, 0..1
uniform float dispersion;
uniform float4 tint;                  // straight alpha
uniform float shine;
uniform float2 light;                 // unit vector toward the light
uniform float saturation;
uniform float4 glow;                  // finger: x, y, radius, strength

$FIELD
// The field plus the thickness of the body at this point: the smaller half
// size of the shape we are in, blended across a merge with the same weights
// as the union, so a small drop never flattens the lens of a large one and
// the neck between them has no seam.
float bodyField(float2 p, out float thick) {
  float d = 1e5;
  thick = 1e5;
  for (int i = 0; i < $MAX_SHAPES; i++) {
    if (float(i) >= count) { break; }
    float4 s = shapes[i];
    float h = min(s.z, s.w);
    float sd = roundedBox(p - s.xy, s.zw, min(radii[i], h));
    if (i == 0) {
      d = sd;
      thick = h;
    } else {
      float w = blend > 0.0 ? clamp(0.5 + 0.5 * (sd - d) / blend, 0.0, 1.0) : step(d, sd);
      thick = mix(h, thick, w);
      d = smoothUnion(d, sd, blend);
    }
  }
  return d;
}

// Exact outward normal of one rounded box.
float2 boxNormal(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  float2 o = max(q, 0.0);
  float len = length(o);
  if (len > 0.0001) { return sign(p) * o / len; }
  return q.x > q.y ? float2(sign(p.x), 0.0) : float2(0.0, sign(p.y));
}

// Shared finish for every pixel: tint, colour boost, the finger glow.
float3 finish(float3 col, float2 p) {
  col = mix(col, tint.rgb, tint.a);
  // Glass reads richer than the page under it: lift saturation a little.
  float luma = dot(col, float3(0.2126, 0.7152, 0.0722));
  col = max(mix(float3(luma), col, saturation), float3(0.0));
  // Real glass gathers light, so deep shadows behind it never stay black.
  col += float3(0.07 * (1.0 - smoothstep(0.0, 0.46, luma)));
  // Soft light under the finger while pressed. Only near the finger, and
  // scaled by the room left above each channel, so bright content keeps
  // its detail and the far side of a large panel does not flash.
  if (glow.w > 0.0) {
    float radius = max(glow.z, 0.001);
    float k = 1.0 - smoothstep(radius * 0.2, radius, distance(p, glow.xy));
    col += max(float3(1.0) - col, float3(0.0)) * (0.16 * glow.w * k);
  }
  return col;
}

half4 main(float2 p) {
  float thick;
  float d = bodyField(p, thick);
  if (d > 0.5) { return half4(0.0); }

  // Height of the curved edge, set by the edge prop, never deeper than the
  // body is thick. A bend larger than the edge is allowed: the picture
  // then folds back on itself near the rim, and the fold shows as a
  // second, smaller outline just inside the edge, the way a thick slab of
  // glass looks. Up to twice the edge, beyond which it turns to mush.
  float band = max(1.0, min(rim, thick * 0.9));

  // Flat middle: nothing bends and no rim light reaches here, so skip the
  // normal and the colour split. Most pixels of a large surface end here.
  // A source may be partly empty (a hidden copy of one control): where it
  // is, the glass stays see-through and only its rim light shows. Colours
  // are worked on unpremultiplied and covered again at the end.
  if (-d > band + 2.0) {
    half4 c = content.eval(p);
    float cov = float(c.a);
    float3 inner = finish(float3(c.rgb) / max(cov, 0.0001), p);
    return half4(half3(min(inner, float3(1.0)) * cov), half(cov));
  }

  // Edge normal. For one shape it is taken from the same box with corners
  // half again as round, so the bend turns smoothly round each corner
  // instead of creasing along its diagonal. Merged shapes use the slope of
  // the joined field.
  float2 n;
  float2 local = float2(0.0);
  float2 halfSize = float2(1.0);
  if (count < 1.5) {
    float4 s0 = shapes[0];
    local = p - s0.xy;
    halfSize = s0.zw;
    float soft = min(radii[0] * 1.5, min(s0.z, s0.w));
    n = boxNormal(local, s0.zw, soft);
  } else {
    float2 g = float2(field(p + float2(1.0, 0.0)) - field(p - float2(1.0, 0.0)),
                      field(p + float2(0.0, 1.0)) - field(p - float2(0.0, 1.0)));
    float gl = length(g);
    n = gl > 0.0001 ? g / gl : float2(0.0);
  }

  // Circular profile: no bend where the edge begins, rising to the full
  // amount at the rim, like the cross-section of a rounded slab of glass.
  // Positive bend pulls the picture inward (a magnifier), negative pushes
  // it outward so the rim shows what surrounds the glass.
  float x = clamp(1.0 + d / band, 0.0, 1.0);
  float lift = 1.0 - sqrt(max(1.0 - x * x, 0.0));
  float b = clamp(bend, -band * 2.0, band * 2.0);
  float2 off = -n * b * lift;
  float2 uv = p + off;

  // Colour split: the picture is sampled at five points along the bend,
  // short of it and past it, and each sample adds the colour that a prism
  // would put there, from red at one end to violet at the other. The
  // spread grows toward the rim and is largest where the edge runs
  // diagonally, where real glass shows the most colour.
  float3 col;
  float cov = float(content.eval(uv).a);
  float k = max(dispersion, 0.0);
  if (k < 0.01) {
    col = content.eval(uv).rgb;
  } else {
    float diag = 1.0;
    if (count < 1.5) {
      float2 q = abs(local) / halfSize;
      diag = 0.35 + 0.65 * min(q.x, q.y) / max(max(q.x, q.y), 0.001);
    }
    float2 dv = off * (0.55 * k * diag);
    col = float3(0.0);
    float3 total = float3(0.0);
    for (int i = 0; i < 5; i++) {
      float f = float(i) / 4.0;              // 0 red end .. 1 violet end
      float3 tone = clamp(float3(1.6 - 3.2 * f, 1.0 - abs(f - 0.5) * 3.2, 3.2 * f - 1.6) + 0.25, 0.0, 1.0);
      col += content.eval(uv + dv * (1.0 - 2.0 * f)).rgb * tone;
      total += tone;
    }
    col /= total;
  }

  col = finish(col / max(cov, 0.0001), p) * cov;

  // Rim: a crisp line a little over a dp wide, brightest where the edge
  // faces the light or faces directly away from it (light passing through
  // the far wall), dimmer on the sides, and a faint glow just inside it.
  float dp = unit;
  float inside = max(-d, 0.0);
  float facing = dot(n, light);
  float catchLight = 0.25 + 0.75 * max(facing, 0.0) + 0.45 * max(-facing, 0.0);
  float line = 1.0 - smoothstep(dp * 0.5, dp * 1.4, inside);
  float halo = (1.0 - smoothstep(dp, dp * 5.0, inside)) * 0.12;
  float glint = shine * catchLight * (0.55 * line + halo);
  col += float3(glint);

  float a = clamp(0.5 - d, 0.0, 1.0);
  float alpha = clamp(max(cov, glint), 0.0, 1.0) * a;
  float3 rgb = min(col * a, float3(alpha));

  // Inner shade: a soft dark band a few dp wide inside the rim, a little
  // heavier on the side away from the light, laid over whatever is there.
  if (depth > 0.0) {
    float ring = 1.0 - smoothstep(0.0, unit * 5.0, inside);
    float away = 0.75 + 0.5 * max(-dot(n, light), 0.0);
    float shade = clamp(depth * 0.24 * ring * away, 0.0, 1.0) * a;
    rgb *= 1.0 - shade;
    alpha += shade * (1.0 - alpha);
  }
  return half4(half3(rgb), half(alpha));
}
"""
