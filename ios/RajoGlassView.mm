/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

#import "RajoGlassView.h"

#import <React/RCTConversions.h>

#import <react/renderer/components/RajoGlassSpec/ComponentDescriptors.h>
#import <react/renderer/components/RajoGlassSpec/Props.h>
#import <react/renderer/components/RajoGlassSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
#define RAJO_HAS_GLASS_SDK 1
#else
#define RAJO_HAS_GLASS_SDK 0
#endif

static BOOL RajoSystemGlassAvailable(void)
{
#if RAJO_HAS_GLASS_SDK
  if (@available(iOS 26.0, *)) {
    return NSClassFromString(@"UIGlassEffect") != nil;
  }
#endif
  return NO;
}

#pragma mark - Touch observer

/// Watches touches without claiming them, so React Native gestures and
/// Pressables inside the glass keep working.
@interface RajoTouchObserver : UIGestureRecognizer <UIGestureRecognizerDelegate>
@property (nonatomic, copy) void (^onTouch)(UITouch *touch, UITouchPhase phase);
@end

@implementation RajoTouchObserver

- (instancetype)init
{
  if (self = [super initWithTarget:nil action:nil]) {
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
    self.delegate = self;
  }
  return self;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  if (self.onTouch) self.onTouch(touches.anyObject, UITouchPhaseBegan);
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  if (self.onTouch) self.onTouch(touches.anyObject, UITouchPhaseMoved);
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  if (self.onTouch) self.onTouch(touches.anyObject, UITouchPhaseEnded);
  self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  if (self.onTouch) self.onTouch(touches.anyObject, UITouchPhaseCancelled);
  self.state = UIGestureRecognizerStateFailed;
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)g
    shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  return YES;
}

@end

#pragma mark - Glass view

@implementation RajoGlassView {
  UIVisualEffectView *_body;
  CAGradientLayer *_rim;
  CAShapeLayer *_rimMask;
  RajoTouchObserver *_observer;
  CGFloat _cornerRadius;
  BOOL _interactive;
  CGFloat _elasticity;
  UIColor *_tint;
  BOOL _systemGlass;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<RajoGlassViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const RajoGlassViewProps>();
    _props = defaultProps;
    _cornerRadius = -1;
    _interactive = YES;
    _elasticity = 1;
    _systemGlass = RajoSystemGlassAvailable();

    _body = [[UIVisualEffectView alloc] initWithEffect:nil];
    _body.userInteractionEnabled = NO;
    _body.clipsToBounds = YES;
    [self insertSubview:_body atIndex:0];

    if (!_systemGlass) {
      // Older iOS: frosted body plus a light rim that is brighter on top,
      // where light would hit a real glass edge.
      _rim = [CAGradientLayer layer];
      _rim.colors = @[
        (id)[UIColor colorWithWhite:1 alpha:0.55].CGColor,
        (id)[UIColor colorWithWhite:1 alpha:0.08].CGColor,
        (id)[UIColor colorWithWhite:1 alpha:0.25].CGColor,
      ];
      _rim.startPoint = CGPointMake(0.2, 0);
      _rim.endPoint = CGPointMake(0.8, 1);
      _rimMask = [CAShapeLayer layer];
      _rimMask.fillColor = UIColor.clearColor.CGColor;
      _rimMask.strokeColor = UIColor.blackColor.CGColor;
      _rimMask.lineWidth = 1.5;
      _rim.mask = _rimMask;
      [_body.layer addSublayer:_rim];
    }

    __weak RajoGlassView *weakSelf = self;
    _observer = [RajoTouchObserver new];
    _observer.onTouch = ^(UITouch *touch, UITouchPhase phase) {
      [weakSelf handleTouch:touch phase:phase];
    };
    [self addGestureRecognizer:_observer];

    [self applyEffect];
  }
  return self;
}

- (void)applyEffect
{
#if RAJO_HAS_GLASS_SDK
  if (_systemGlass) {
    if (@available(iOS 26.0, *)) {
      UIGlassEffect *glass = [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
      glass.interactive = _interactive;
      glass.tintColor = _tint;
      _body.effect = nil;
      _body.effect = glass;
      return;
    }
  }
#endif
  _body.effect = [UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemUltraThinMaterial];
  _body.contentView.backgroundColor = _tint;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldP = *std::static_pointer_cast<RajoGlassViewProps const>(_props);
  const auto &newP = *std::static_pointer_cast<RajoGlassViewProps const>(props);

  BOOL effectChanged = NO;
  if (oldP.glassTint != newP.glassTint) {
    _tint = RCTUIColorFromSharedColor(newP.glassTint);
    effectChanged = YES;
  }
  if (oldP.interactive != newP.interactive) {
    _interactive = newP.interactive;
    effectChanged = YES;
  }
  if (oldP.cornerRadius != newP.cornerRadius) {
    _cornerRadius = newP.cornerRadius;
    [self setNeedsLayout];
  }
  _elasticity = newP.elasticity;

  [super updateProps:props oldProps:oldProps];
  if (effectChanged) [self applyEffect];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  CGRect b = self.bounds;
  _body.bounds = CGRectMake(0, 0, b.size.width, b.size.height);
  _body.center = CGPointMake(CGRectGetMidX(b), CGRectGetMidY(b));
  CGFloat r = _cornerRadius < 0 ? MIN(b.size.width, b.size.height) / 2 : _cornerRadius;
  _body.layer.cornerRadius = r;
  _body.layer.cornerCurve = kCACornerCurveContinuous;
  if (_rim) {
    _rim.frame = _body.bounds;
    _rimMask.path = [UIBezierPath bezierPathWithRoundedRect:CGRectInset(_body.bounds, 0.75, 0.75)
                                               cornerRadius:MAX(r - 0.75, 0)].CGPath;
  }
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)child index:(NSInteger)index
{
  [self insertSubview:child atIndex:index + 1];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)child index:(NSInteger)index
{
  [child removeFromSuperview];
}

#pragma mark Physics

- (void)handleTouch:(UITouch *)touch phase:(UITouchPhase)phase
{
  if (!_interactive || _elasticity <= 0) return;
  CGSize size = self.bounds.size;
  if (size.width <= 0 || size.height <= 0) return;

  if (phase == UITouchPhaseEnded || phase == UITouchPhaseCancelled) {
    [UIView animateWithDuration:0.65
                          delay:0
         usingSpringWithDamping:0.42
          initialSpringVelocity:0.6
                        options:UIViewAnimationOptionAllowUserInteraction | UIViewAnimationOptionBeginFromCurrentState
                     animations:^{
                       self->_body.transform = CGAffineTransformIdentity;
                     }
                     completion:nil];
    return;
  }

  CGPoint p = [touch locationInView:self];
  CGFloat e = _elasticity;
  CGFloat offX = p.x - size.width / 2;
  CGFloat offY = p.y - size.height / 2;
  CGFloat limit = MIN(size.width, size.height) * 0.22 * e;
  CGFloat px = [self rubber:offX * 0.14 * e limit:limit];
  CGFloat py = [self rubber:offY * 0.14 * e limit:limit];
  CGFloat dist = hypot(offX, offY);
  CGFloat reach = MIN(dist / MAX(size.width, size.height), 1.2);
  CGFloat stretchX = dist > 1 ? 0.10 * e * reach * fabs(offX) / dist : 0;
  CGFloat stretchY = dist > 1 ? 0.10 * e * reach * fabs(offY) / dist : 0;
  // Apple's interactive glass already swells on touch; only add our own
  // swell where we draw the glass ourselves.
  CGFloat grow = _systemGlass ? 1.0 : 1.045;
  CGFloat sx = grow * (1 + stretchX - stretchY * 0.5);
  CGFloat sy = grow * (1 + stretchY - stretchX * 0.5);

  CGAffineTransform t = CGAffineTransformMakeTranslation(px, py);
  t = CGAffineTransformScale(t, sx, sy);
  [UIView animateWithDuration:phase == UITouchPhaseBegan ? 0.35 : 0.18
                        delay:0
       usingSpringWithDamping:0.7
        initialSpringVelocity:0
                      options:UIViewAnimationOptionAllowUserInteraction | UIViewAnimationOptionBeginFromCurrentState
                   animations:^{
                     self->_body.transform = t;
                   }
                   completion:nil];
}

- (CGFloat)rubber:(CGFloat)v limit:(CGFloat)limit
{
  if (limit <= 0) return 0;
  CGFloat a = fabs(v);
  CGFloat r = limit * (1 - 1 / (a / limit + 1));
  return v < 0 ? -r : r;
}

@end

#pragma mark - Source

@implementation RajoGlassSource {
  BOOL _concealed;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<RajoGlassSourceComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const RajoGlassSourceProps>();
    _props = defaultProps;
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &newP = *std::static_pointer_cast<RajoGlassSourceProps const>(props);
  _concealed = newP.hidden;
  self.hidden = _concealed || _layoutMetrics.displayType == DisplayType::None;
  [super updateProps:props oldProps:oldProps];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics
{
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  // The layout pass sets `hidden` for display: none; keep ours on top.
  self.hidden = _concealed || layoutMetrics.displayType == DisplayType::None;
}

@end

#pragma mark - Fade

@implementation RajoGlassFade {
  UIVisualEffectView *_blur;
  CAGradientLayer *_mask;
  CAGradientLayer *_wash;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<RajoGlassFadeComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const RajoGlassFadeProps>();
    _props = defaultProps;
    self.userInteractionEnabled = NO;
    _blur = [[UIVisualEffectView alloc]
        initWithEffect:[UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemUltraThinMaterial]];
    UIView *maskView = [UIView new];
    _mask = [CAGradientLayer layer];
    _mask.colors = @[ (id)UIColor.blackColor.CGColor, (id)UIColor.clearColor.CGColor ];
    [maskView.layer addSublayer:_mask];
    _blur.maskView = maskView;
    [self addSubview:_blur];
    _wash = [CAGradientLayer layer];
    [self.layer addSublayer:_wash];
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &newP = *std::static_pointer_cast<RajoGlassFadeProps const>(props);
  BOOL top = newP.edge == RajoGlassFadeEdge::Top;
  // Both gradients run from the edge inward.
  for (CAGradientLayer *g in @[ _mask, _wash ]) {
    g.startPoint = CGPointMake(0.5, top ? 0 : 1);
    g.endPoint = CGPointMake(0.5, top ? 1 : 0);
  }
  UIColor *color = RCTUIColorFromSharedColor(newP.fadeColor);
  _wash.colors = color ? @[ (id)color.CGColor, (id)[color colorWithAlphaComponent:0].CGColor ] : nil;
  _blur.hidden = newP.blur <= 0;
  [super updateProps:props oldProps:oldProps];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  _blur.frame = self.bounds;
  _blur.maskView.frame = _blur.bounds;
  _mask.frame = _blur.bounds;
  _wash.frame = self.bounds;
  [CATransaction commit];
}

@end

#pragma mark - Container

@implementation RajoGlassContainer {
  UIVisualEffectView *_merge;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<RajoGlassContainerComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const RajoGlassContainerProps>();
    _props = defaultProps;
#if RAJO_HAS_GLASS_SDK
    if (RajoSystemGlassAvailable()) {
      if (@available(iOS 26.0, *)) {
        UIGlassContainerEffect *effect = [UIGlassContainerEffect new];
        effect.spacing = 16;
        _merge = [[UIVisualEffectView alloc] initWithEffect:effect];
        _merge.frame = self.bounds;
        _merge.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
        [self addSubview:_merge];
      }
    }
#endif
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldP = *std::static_pointer_cast<RajoGlassContainerProps const>(_props);
  const auto &newP = *std::static_pointer_cast<RajoGlassContainerProps const>(props);
#if RAJO_HAS_GLASS_SDK
  if (_merge && oldP.spacing != newP.spacing) {
    if (@available(iOS 26.0, *)) {
      UIGlassContainerEffect *effect = [UIGlassContainerEffect new];
      effect.spacing = newP.spacing;
      _merge.effect = effect;
    }
  }
#endif
  [super updateProps:props oldProps:oldProps];
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)child index:(NSInteger)index
{
  if (_merge) {
    [_merge.contentView insertSubview:child atIndex:index];
  } else {
    [self insertSubview:child atIndex:index];
  }
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)child index:(NSInteger)index
{
  [child removeFromSuperview];
}

@end
