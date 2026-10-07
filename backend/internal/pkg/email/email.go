package email

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

// MailService sends the account emails through the Mailtrap sending API.
type MailService struct {
	token       string
	senderEmail string
	senderName  string
	client      *http.Client
}

type mailtrapRequest struct {
	From    sender      `json:"from"`
	To      []recipient `json:"to"`
	Subject string      `json:"subject"`
	HTML    string      `json:"html"`
}

type sender struct {
	Email string `json:"email"`
	Name  string `json:"name"`
}

type recipient struct {
	Email string `json:"email"`
}

func NewMailService(token, senderEmail, senderName string) *MailService {
	return &MailService{
		token:       token,
		senderEmail: senderEmail,
		senderName:  senderName,
		// A slow mail API must never hold a request (or a goroutine) for long.
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

// codeEmail is the body of an email carrying a 6-digit code.
func codeEmail(title, intro, code, outro string) string {
	return fmt.Sprintf(`
		<div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
			<h2 style="color: #2D3436; text-align: center;">%s</h2>
			<p>%s</p>
			<div style="background: #f9f9f9; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
				<span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #10B981;">%s</span>
			</div>
			<p>%s</p>
			<p style="color: #636E72; font-size: 12px; margin-top: 30px;">If you didn't ask for this, you can safely ignore this email.</p>
		</div>
	`, title, intro, code, outro)
}

func (s *MailService) SendResetToken(to string, token string) error {
	return s.send(to, "Reset your Rahla password", codeEmail(
		"Reset your Rahla password",
		"Salaam, you asked to reset the password of your Rahla account.",
		token,
		"Enter this 6-digit code in the app to choose a new password. It expires in 15 minutes.",
	))
}

func (s *MailService) SendVerificationCode(to string, code string) error {
	return s.send(to, "Confirm your email for Rahla", codeEmail(
		"Confirm your email",
		"Salaam, welcome to Rahla! Confirm that this address is yours.",
		code,
		"Enter this 6-digit code in the app. It expires in 24 hours.",
	))
}

func (s *MailService) send(to, subject, html string) error {
	payload, err := json.Marshal(mailtrapRequest{
		From:    sender{Email: s.senderEmail, Name: s.senderName},
		To:      []recipient{{Email: to}},
		Subject: subject,
		HTML:    html,
	})
	if err != nil {
		return err
	}
	req, err := http.NewRequest("POST", "https://send.api.mailtrap.io/api/send", bytes.NewBuffer(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+s.token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("mailtrap api error: status code %d", resp.StatusCode)
	}
	return nil
}
