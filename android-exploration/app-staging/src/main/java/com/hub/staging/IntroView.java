package com.hub.staging;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.View;

/** Silent Hub-specific mark-to-wordmark reveal on black. */
final class IntroView extends View {
  static final long DURATION = LaunchTimeline.DURATION_MS;
  private final long start = SystemClock.elapsedRealtime();
  private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Path mark = new Path();
  private final boolean motion = ValueAnimator.areAnimatorsEnabled();
  IntroView(Context context) { super(context); setContentDescription("Hub is opening"); }

  @Override protected void onDraw(Canvas canvas) {
    super.onDraw(canvas);
    long elapsed = motion ? Math.max(0, SystemClock.elapsedRealtime() - start) : DURATION;
    float unit = Math.min(getWidth(), getHeight());
    float cx = getWidth() * .5f, cy = getHeight() * .48f;
    canvas.drawColor(Color.BLACK);
    float u = unit * .075f;
    float scale = LaunchTimeline.markScale(elapsed);
    canvas.save();
    canvas.translate(cx + LaunchTimeline.markOffset(elapsed) * unit, cy);
    canvas.scale(scale, scale);
    mark.reset();
    mark.moveTo(-.63f*u,-u); mark.lineTo(-.28f*u,-u); mark.lineTo(-.28f*u,.12f*u);
    mark.lineTo(.28f*u,-.03f*u); mark.lineTo(.28f*u,-u); mark.lineTo(.63f*u,-u);
    mark.lineTo(.63f*u,u); mark.lineTo(.28f*u,u); mark.lineTo(.28f*u,.33f*u);
    mark.lineTo(-.28f*u,.48f*u); mark.lineTo(-.28f*u,u); mark.lineTo(-.63f*u,u); mark.close();
    paint.setStyle(Paint.Style.FILL); paint.setColor(0xffe50928);
    canvas.drawPath(mark, paint);
    canvas.restore();
    float reveal = LaunchTimeline.wordReveal(elapsed);
    if (reveal > 0) {
      paint.setTypeface(Typeface.create("sans-serif-condensed", Typeface.BOLD));
      paint.setTextAlign(Paint.Align.LEFT);
      paint.setTextSize(unit * .145f);
      paint.setColor(0xffe50928);
      float x = cx - unit * .23f;
      canvas.save();
      canvas.clipRect(x, cy - unit*.13f, x + unit*.48f * reveal, cy + unit*.13f);
      canvas.drawText("HUB", x, cy - (paint.ascent() + paint.descent()) * .5f, paint);
      canvas.restore();
    }
    if (motion && elapsed < DURATION) postInvalidateOnAnimation();
  }
}
