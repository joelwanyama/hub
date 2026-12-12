package com.hub.staging;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.View;

/** Original Hub-branded, silent cinematic launch animation. */
final class IntroView extends View {
  static final long DURATION = 2900;
  private final long start = SystemClock.elapsedRealtime();
  private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Path mark = new Path();
  private final boolean motion = ValueAnimator.areAnimatorsEnabled();
  IntroView(Context context) { super(context); setContentDescription("Hub is opening"); }
  private static float clamp(float v) { return Math.max(0, Math.min(1, v)); }
  private static float ease(float v) { float x=clamp(v); return 1-(1-x)*(1-x)*(1-x); }
  private int alpha(float v) { return Math.round(255*clamp(v)); }
  @Override protected void onDraw(Canvas c) {
    super.onDraw(c);
    float t = motion ? clamp((SystemClock.elapsedRealtime()-start)/(float)DURATION) : 1f;
    int w=getWidth(), h=getHeight(); float unit=Math.min(w,h), cx=w*.5f, cy=h*.46f;
    c.drawColor(Color.rgb(5,5,9));
    // Diffuse, moving backlight establishes depth without flashing.
    float glow = ease((t-.04f)/.30f);
    paint.setShader(new RadialGradient(cx,cy,unit*.82f,new int[]{Color.argb(alpha(.30f*glow),125,3,25),Color.argb(alpha(.13f*glow),58,0,17),Color.TRANSPARENT},null,Shader.TileMode.CLAMP));
    c.drawRect(0,0,w,h,paint); paint.setShader(null);
    // Red light ribbons move past and converge towards the Hub mark.
    c.save(); c.translate(cx,cy); c.rotate(-18);
    for(int i=0;i<7;i++) {
      float y=(i-3)*unit*.035f; float travel=(t*1.9f-.6f)*unit;
      float startX=-unit*.8f+travel*(.55f+i*.055f);
      paint.setStrokeWidth(unit*(i==3?.004f:.0018f)); paint.setStyle(Paint.Style.STROKE);
      paint.setShader(new LinearGradient(startX-unit*.34f,y,startX+unit*.34f,y,new int[]{Color.TRANSPARENT,Color.argb(alpha(.24f*glow),245,35,62),Color.TRANSPARENT},null,Shader.TileMode.CLAMP));
      c.drawLine(startX-unit*.34f,y,startX+unit*.34f,y,paint);
    }
    paint.setShader(null); paint.setStyle(Paint.Style.FILL); c.restore();
    // Build the actual H as a red, angled ribbon mark, revealing from left to right.
    float u=unit*.20f, scale=.91f+.09f*ease(t/.60f); c.save(); c.translate(cx,cy-unit*.035f); c.scale(scale,scale);
    mark.reset(); mark.moveTo(-.63f*u,-u); mark.lineTo(-.28f*u,-u); mark.lineTo(-.28f*u,.12f*u);
    mark.lineTo(.28f*u,-.03f*u); mark.lineTo(.28f*u,-u); mark.lineTo(.63f*u,-u);
    mark.lineTo(.63f*u,u); mark.lineTo(.28f*u,u); mark.lineTo(.28f*u,.33f*u);
    mark.lineTo(-.28f*u,.48f*u); mark.lineTo(-.28f*u,u); mark.lineTo(-.63f*u,u); mark.close();
    c.save(); c.clipRect(-u*1.2f,-u*1.2f,-u*1.2f+u*2.4f*ease((t-.12f)/.52f),u*1.2f);
    paint.setShader(new LinearGradient(-u,-u,u,u,new int[]{0xfff82d40,0xffdf001d,0xff8f0017},null,Shader.TileMode.CLAMP));
    paint.setShadowLayer(u*.16f,0,0,Color.argb(alpha(.50f*glow),220,0,35)); c.drawPath(mark,paint); paint.clearShadowLayer(); paint.setShader(null);
    // A single controlled light sweep across the existing mark, not a flicker.
    c.save(); c.clipPath(mark); float sweep=(-2.0f+4.0f*ease((t-.32f)/.50f))*u;
    paint.setShader(new LinearGradient(sweep-u*.35f,0,sweep+u*.35f,0,new int[]{Color.TRANSPARENT,Color.argb(alpha(.38f*glow),255,200,205),Color.TRANSPARENT},null,Shader.TileMode.CLAMP));
    c.drawRect(-u,-u*1.1f,u,u*1.1f,paint); paint.setShader(null); c.restore(); c.restore(); c.restore();
    float words=ease((t-.47f)/.24f); paint.setTextAlign(Paint.Align.CENTER); paint.setTypeface(Typeface.create("sans-serif-condensed",Typeface.BOLD));
    paint.setTextSize(unit*.085f); paint.setColor(Color.argb(alpha(words),245,244,246));
    c.drawText("H U B",cx,cy+unit*.285f,paint);
    float underline=ease((t-.60f)/.23f); paint.setColor(Color.argb(alpha(.9f*underline),230,24,49));
    float line=unit*.20f*underline; c.drawRoundRect(new RectF(cx-line,cy+unit*.318f,cx+line,cy+unit*.323f),unit*.01f,unit*.01f,paint);
    paint.setTypeface(Typeface.create("sans-serif",Typeface.NORMAL));paint.setTextSize(unit*.031f);paint.setColor(Color.argb(alpha(ease((t-.66f)/.20f)*.78f),214,210,215));
    c.drawText("YOUR WORLD.  ONE HUB.",cx,cy+unit*.373f,paint);
    if (t < 1f && motion) postInvalidateOnAnimation();
  }
}
