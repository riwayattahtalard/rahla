package email

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
)

type MailService struct {
	token       string
	senderEmail string
	senderName  string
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
	}
}

func (s *MailService) SendResetToken(to string, token string) error {
	url := "https://send.api.mailtrap.io/api/send"

	bodyHTML := fmt.Sprintf(`
		<div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
			<h2 style="color: #2D3436; text-align: center;">Reset your Quarn Password</h2>
			<p>Salaam, you requested a password reset for your Quarn account.</p>
			<div style="background: #f9f9f9; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
				<span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #10B981;">%s</span>
			</div>
			<p>Enter this 6-digit code in the app to set a new password. This token expires in 1 hour.</p>
			<p style="color: #636E72; font-size: 12px; margin-top: 30px;">If you didn't request this, you can safely ignore this email.</p>
		</div>
	`, token)

	reqPayload := mailtrapRequest{
		From: sender{
			Email: s.senderEmail,
			Name:  s.senderName,
		},
		To: []recipient{
			{Email: to},
		},
		Subject: "Reset your Quarn Password",
		HTML:    bodyHTML,
	}

	jsonPayload, err := json.Marshal(reqPayload)
	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonPayload))
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+s.token)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		return fmt.Errorf("mailtrap api error: status code %d", resp.StatusCode)
	}

	return nil
}
