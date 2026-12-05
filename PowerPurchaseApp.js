import React, {useCallback, useEffect, useRef, useState} from 'react';
import {BackHandler, SafeAreaView, StatusBar, StyleSheet, Text, View, Pressable, ActivityIndicator} from 'react-native';
import {WebView} from 'react-native-webview';

const APP_URL = 'https://jianfotoohi499-pixel.github.io/Rasadgar/?app=android&v=16';

export default function PowerPurchaseApp() {
  const web = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const handleBack = useCallback(() => {
    if (canGoBack && web.current) {
      web.current.goBack();
      return true;
    }
    return false;
  }, [canGoBack]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#071a33" />
      {loading && !failed ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#4ea1ff" />
          <Text style={styles.message}>در حال بارگذاری رصدگر قدرت خرید…</Text>
        </View>
      ) : null}
      {failed ? (
        <View style={styles.error}>
          <Text style={styles.title}>اتصال به برنامه برقرار نشد</Text>
          <Text style={styles.message}>اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</Text>
          <Pressable style={styles.button} onPress={() => {setFailed(false); setLoading(true); web.current?.reload();}}>
            <Text style={styles.buttonText}>تلاش مجدد</Text>
          </Pressable>
        </View>
      ) : null}
      <WebView
        ref={web}
        source={{uri: APP_URL}}
        style={styles.web}
        javaScriptEnabled
        domStorageEnabled
        databaseEnabled
        cacheEnabled
        incognito={false}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        originWhitelist={['https://*']}
        mixedContentMode="never"
        onLoadStart={() => {setLoading(true); setFailed(false);}}
        onLoadEnd={() => setLoading(false)}
        onError={() => {setLoading(false); setFailed(true);}}
        onHttpError={(event) => {
          if (event.nativeEvent.statusCode >= 500) {setLoading(false); setFailed(true);}
        }}
        onNavigationStateChange={(state) => setCanGoBack(state.canGoBack)}
        pullToRefreshEnabled
        allowsBackForwardNavigationGestures
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#071a33'},
  web: {flex: 1, backgroundColor: '#071a33'},
  loading: {position: 'absolute', zIndex: 2, top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#071a33'},
  error: {position: 'absolute', zIndex: 3, top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: '#071a33'},
  title: {fontSize: 20, fontWeight: '700', color: '#ffffff', textAlign: 'center', marginBottom: 12},
  message: {fontSize: 15, color: '#d8e6f7', textAlign: 'center', marginTop: 12},
  button: {marginTop: 22, backgroundColor: '#087cf0', paddingHorizontal: 28, paddingVertical: 13, borderRadius: 12},
  buttonText: {fontSize: 16, fontWeight: '700', color: '#ffffff'}
});
