#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface CrystalSchemeHandler : NSObject <WKURLSchemeHandler>
@property (nonatomic, strong) NSData *htmlData;
@end

@implementation CrystalSchemeHandler

- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)urlSchemeTask {
    NSURL *url = urlSchemeTask.request.URL;
    NSDictionary *headers = @{
        @"Content-Type": @"text/html; charset=utf-8",
        @"Content-Length": [NSString stringWithFormat:@"%lu", (unsigned long)self.htmlData.length],
        @"Cache-Control": @"no-cache"
    };
    NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:url
                                                              statusCode:200
                                                             HTTPVersion:@"HTTP/1.1"
                                                            headerFields:headers];
    [urlSchemeTask didReceiveResponse:response];
    [urlSchemeTask didReceiveData:self.htmlData];
    [urlSchemeTask didFinish];
}

- (void)webView:(WKWebView *)webView stopURLSchemeTask:(id<WKURLSchemeTask>)urlSchemeTask {
    // Nothing to cancel for in-memory static HTML
}

@end

@interface CrystalWebView : WKWebView
@end

@implementation CrystalWebView
- (BOOL)acceptsFirstResponder {
    return YES;
}
@end

@interface AppDelegate : NSObject <NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate>
@property (nonatomic, strong) NSWindow *window;
@property (nonatomic, strong) CrystalWebView *webView;
@property (nonatomic, strong) CrystalSchemeHandler *schemeHandler;
@end

@implementation AppDelegate

- (void)setupMainMenu {
    NSMenu *mainMenu = [[NSMenu alloc] init];

    NSMenuItem *appMenuItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:appMenuItem];
    NSMenu *appMenu = [[NSMenu alloc] initWithTitle:@"Crystal Forest"];
    [appMenu addItemWithTitle:@"About Crystal Forest"
                       action:@selector(orderFrontStandardAboutPanel:)
                keyEquivalent:@""];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"Hide Crystal Forest"
                       action:@selector(hide:)
                keyEquivalent:@"h"];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"Quit Crystal Forest"
                       action:@selector(terminate:)
                keyEquivalent:@"q"];
    [appMenuItem setSubmenu:appMenu];

    NSMenuItem *windowMenuItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:windowMenuItem];
    NSMenu *windowMenu = [[NSMenu alloc] initWithTitle:@"Window"];
    [windowMenu addItemWithTitle:@"Minimize"
                          action:@selector(performMiniaturize:)
                   keyEquivalent:@"m"];
    [windowMenu addItemWithTitle:@"Zoom"
                          action:@selector(performZoom:)
                   keyEquivalent:@""];
    NSMenuItem *fsItem = [[NSMenuItem alloc] initWithTitle:@"Toggle Full Screen"
                                                    action:@selector(toggleFullScreen:)
                                             keyEquivalent:@"f"];
    [fsItem setKeyEquivalentModifierMask:(NSEventModifierFlagCommand | NSEventModifierFlagControl)];
    [windowMenu addItem:fsItem];
    [windowMenuItem setSubmenu:windowMenu];

    [NSApp setMainMenu:mainMenu];
    [NSApp setWindowsMenu:windowMenu];
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    [self setupMainMenu];

    NSString *htmlPath = [[NSBundle mainBundle] pathForResource:@"index" ofType:@"html"];
    NSData *htmlData = htmlPath ? [NSData dataWithContentsOfFile:htmlPath] : nil;
    if (!htmlData) {
        NSAlert *alert = [[NSAlert alloc] init];
        alert.messageText = @"Crystal Forest";
        alert.informativeText = @"Game bundle index.html could not be found in app resources.";
        [alert runModal];
        [NSApp terminate:nil];
        return;
    }

    self.schemeHandler = [[CrystalSchemeHandler alloc] init];
    self.schemeHandler.htmlData = htmlData;

    WKWebViewConfiguration *config = [[WKWebViewConfiguration alloc] init];
    config.websiteDataStore = [WKWebsiteDataStore defaultDataStore];
    config.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    [config setURLSchemeHandler:self.schemeHandler forURLScheme:@"crystalforest"];

    NSRect frame = NSMakeRect(0, 0, 1280, 720);
    NSWindowStyleMask style = NSWindowStyleMaskTitled |
                              NSWindowStyleMaskClosable |
                              NSWindowStyleMaskMiniaturizable |
                              NSWindowStyleMaskResizable;

    self.window = [[NSWindow alloc] initWithContentRect:frame
                                              styleMask:style
                                                backing:NSBackingStoreBuffered
                                                  defer:NO];
    self.window.title = @"Crystal Forest";
    self.window.delegate = self;
    self.window.minSize = NSMakeSize(640, 360);
    self.window.contentAspectRatio = NSMakeSize(16, 9);
    self.window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
    self.window.backgroundColor = [NSColor colorWithRed:0.06 green:0.10 blue:0.16 alpha:1.0];

    self.webView = [[CrystalWebView alloc] initWithFrame:frame configuration:config];
    self.webView.navigationDelegate = self;
    self.webView.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    [self.webView setValue:@NO forKey:@"drawsBackground"];

    self.window.contentView = self.webView;
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [self.window makeFirstResponder:self.webView];

    NSURL *gameURL = [NSURL URLWithString:@"crystalforest://game/index.html"];
    [self.webView loadRequest:[NSURLRequest requestWithURL:gameURL]];

    [NSApp activateIgnoringOtherApps:YES];
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    [self.window makeKeyAndOrderFront:nil];
    [self.window makeFirstResponder:self.webView];
    [self.webView evaluateJavaScript:@"window.focus(); const c = document.getElementById('game-canvas'); if (c) c.focus();"
                   completionHandler:nil];
}

- (void)windowDidBecomeKey:(NSNotification *)notification {
    [self.window makeFirstResponder:self.webView];
    [self.webView evaluateJavaScript:@"window.focus();" completionHandler:nil];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    return YES;
}

@end

int main(int argc, const char * argv[]) {
    @autoreleasepool {
        NSApplication *app = [NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        AppDelegate *delegate = [[AppDelegate alloc] init];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
