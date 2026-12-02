/* global firebase */
importScripts('https://www.gstatic.com/firebasejs/12.8.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/12.8.0/firebase-messaging-compat.js')
firebase.initializeApp({apiKey:'AIzaSyDJbDkxgWgqwl-6o9anegbYlaJra_ZzQaw',authDomain:'servo-ea61a.firebaseapp.com',projectId:'servo-ea61a',storageBucket:'servo-ea61a.firebasestorage.app',messagingSenderId:'440427822460',appId:'1:440427822460:web:a1094bda773cfb0e7eb8f9'})
firebase.messaging().onBackgroundMessage(payload=>{
 // FCM displays notification payloads automatically; do not display them twice.
 if(payload.notification)return
 const data=payload.data||{}
 return self.registration.showNotification(data.title||'PoulTrack',{body:data.body||'You have a new farm notification.',icon:'/logoo.png',tag:data.notificationId||'poultrack-alert'})
})
