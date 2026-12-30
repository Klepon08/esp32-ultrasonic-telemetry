#include <WiFi.h>
#include <Firebase_ESP_Client.h>
#include "secrets.h"

// HC-SR04 sensor configuration
const int trigPin = 5;
const int echoPin = 18;
#define SOUND_SPEED 0.034

// Firebase client state
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

unsigned long sendDataPrevMillis = 0;
bool signupOK = false;
float distanceCm;

float readDistance() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH);
  return duration * SOUND_SPEED / 2;
}

void setup() {
  Serial.begin(115200);

  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(300);
  }
  Serial.println();
  Serial.print("Connected IP: ");
  Serial.println(WiFi.localIP());

  // Legacy token loaded from local secrets.h (excluded from Git via .gitignore)
  config.signer.tokens.legacy_token = FIREBASE_LEGACY_TOKEN;
  config.database_url = DATABASE_URL;

  signupOK = true;
  Serial.println("Firebase ready (legacy token mode).");

  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
}

void loop() {
  // Send readings every 2 seconds to keep RTDB writes bounded
  if (Firebase.ready() && signupOK && (millis() - sendDataPrevMillis > 2000 || sendDataPrevMillis == 0)) {
    sendDataPrevMillis = millis();

    distanceCm = readDistance();

    if (distanceCm > 0 && distanceCm < 400) {
      Serial.print("Distance: ");
      Serial.print(distanceCm);
      Serial.println(" cm");

      // Overwrite latest reading for dashboard and AI diagnostics
      if (Firebase.RTDB.setFloat(&fbdo, "sensor/jarak", distanceCm)) {
        Serial.print("Realtime OK | ");
      } else {
        Serial.print("Realtime failed | ");
      }

      // Append historical sample for chart and reporting
      if (Firebase.RTDB.pushFloat(&fbdo, "sensor/riwayat", distanceCm)) {
        Serial.println("History OK");
      } else {
        Serial.println("History failed: " + fbdo.errorReason());
      }
    } else {
      Serial.println("Sensor reading out of range");
    }
  }
}