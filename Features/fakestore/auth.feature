@fakestore @auth
Feature: FakeStoreAPI - Auth
  As a quality team
  We want to validate the login endpoint
  So that only valid credentials obtain a session token

  # The credentials below are the public demo accounts published in the API documentation.

  @smoke @regression @write
  Scenario Outline: Log in with the valid user "<username>"
    When I log in with username "<username>" and password "<password>"
    Then the response status code is 201
    And the response header "content-type" contains "application/json"
    And the response matches the "loginToken" schema

    Examples:
      | username | password |
      | mor_2314 | 83r5^_   |
      | johnd    | m38rmF$  |

  @regression @negative @write
  Scenario Outline: Reject the login with <reason>
    When I log in with username "<username>" and password "<password>"
    Then the response status code is <status>
    And the response body contains the text "<message>"

    Examples:
      | reason            | username | password  | status | message                                               |
      | a wrong password  | mor_2314 | wrong-pwd | 401    | username or password is incorrect                     |
      | an unknown user   | nobody   | 83r5^_    | 401    | username or password is incorrect                     |
      | empty credentials |          |           | 400    | username and password are not provided in JSON format |
