@fakestore @security
Feature: FakeStoreAPI - Authentication and security findings
  As a quality team
  We want to characterize how the API issues tokens and protects data
  So that every security gap is visible, documented and detected if it changes

  # Scenarios tagged @finding assert a weakness the API has today. They are
  # characterization tests: they pass while the gap exists and fail the day it is
  # fixed, which is the signal to turn them into a positive security check.

  # Non-repudiation: the token is signed and bound to one identity and one issue time.
  @smoke @regression @authentication @write
  Scenario Outline: The token of "<username>" is signed and identifies its owner
    When I log in with username "<username>" and password "<password>"
    Then the response status code is 201
    And the token header field "alg" equals "HS256"
    And the token payload field "user" equals "<username>"
    And the token payload identifies a user and its issue time
    And the token payload has no "password" claim
    And the response has no "set-cookie" header

    Examples:
      | username | password |
      | mor_2314 | 83r5^_   |
      | johnd    | m38rmF$  |

  # A stolen token (from local storage, a log or a proxy) can be replayed forever.
  @regression @finding @authentication @write
  Scenario Outline: Finding - the token of "<username>" never expires
    When I log in with username "<username>" and password "<password>"
    Then the response status code is 201
    And the token payload has no "exp" claim

    Examples:
      | username | password |
      | mor_2314 | 83r5^_   |

  @regression @finding @brute-force @write
  Scenario Outline: Finding - <attempts> failed logins do not lock or throttle "<username>"
    When I attempt to log in <attempts> times as "<username>" with wrong passwords
    Then every login attempt was answered with status 401
    When I log in with username "<username>" and password "<password>"
    Then the response status code is 201

    Examples:
      | attempts | username | password |
      | 5        | mor_2314 | 83r5^_   |

  @regression @finding @authorization @write
  Scenario Outline: Finding - an anonymous client can delete the <resource> with id <id>
    When I delete the <resource> with id <id>
    Then the response status code is 200
    And the response field "id" equals "<id>"

    Examples:
      | resource | id |
      | product  | 2  |
      | cart     | 2  |
      | user     | 2  |

  @regression @finding @data-exposure
  Scenario Outline: Finding - the user with id <id> is returned with its password in clear text
    When I request the user with id <id>
    Then the response status code is 200
    And the response exposes a non-empty field "password"

    Examples:
      | id |
      | 1  |
      | 2  |

  @regression @finding @transport
  Scenario Outline: Finding - responses lack the security header <header>
    When I request the list of products with limit 1
    Then the response status code is 200
    And the response has no "<header>" header

    Examples:
      | header                    |
      | strict-transport-security |
      | x-content-type-options    |
      | x-frame-options           |

  @regression @finding @transport
  Scenario Outline: Finding - responses disclose <header> as "<value>"
    When I request the list of products with limit 1
    Then the response status code is 200
    And the response header "<header>" contains "<value>"

    Examples:
      # Any website can read the API from a browser, and the server technology is advertised.
      | header                      | value   |
      | access-control-allow-origin | *       |
      | x-powered-by                | Express |
